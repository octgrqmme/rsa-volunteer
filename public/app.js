import { renderTaskFlow } from './task-flow.js';
import { coalesceRefresh } from './load-coordinator.js';
import { sortTasks,taskBucket,priorityBadge,focusLabels,taskMatchesFocus,renderTaskWorkload } from './task-workload.js';
import { renderProjectOverview } from './project-overview.js';
import { renderEvaluation, evaluationForm } from './evaluation.js';
import { bindSroiEditor } from './sroi-ui.js';
import { bindSroiWorkspace } from './sroi-workspace.js';
import { renderAAR } from './aar.js';
import { renderProposal, getProposalDraft, proposalPayload, proposalSteps, proposalPhotoIds, collectProposal, editProposalRows, moveProposalRow, reorderProposalRows, mergeWorkspaceProposal, proposalBudgetSummary, updateProposalBudgetSummary, parsePastedActivityTable, resizeActivityTable } from './proposal.js';
import { isAutomaticBudgetTotal, syncBudgetTotalInput } from './budget-line.js';
import { renderSummary, getSummaryDraft, summaryPayload, collectSummary, editSummaryRows, moveSummaryRow, syncSummary, pullWorkspaceSummary } from './summary.js';
import { renderSigning, renderSigningGuide, setupSignaturePad } from './signing.js';
import { latestApproval } from './approval-version.js';
import { renderFinance, budgetCanRemove, budgetCategory, budgetRenamePlan, SHARED_BUDGET_CATEGORY, BUDGET_UNCATEGORIZED } from './finance.js';
import { expenseEntries, expenseEntriesByPaymentDate, expenseUpdate } from './expense-ledger.js';
import { bindExpenseBrowser } from './expense-browser.js';
import { billGroupsFor, billGroupMapFor, billGroupSummary, WELFARE_CATEGORY } from './bill-groups.js';
let financeView='expenses';
const expenseFilters={};
import { budgetBalances, filterBudgetTargets, validateBudgetTransfer } from './budget-transfers.js';
import { personalAlerts, renderAlerts, renderProfile, renderExpenseDialog } from './workspace-extras.js';
import { renderCalendar, firstScheduleDate, scheduleEvents } from './calendar.js';
import { renderPlanning, WORKPLAN_STAGES, WORKPLAN_TEMPLATES, findRoadmapTask } from './planning.js';
import { mountMindmap, resetMindmapViewport, taskDependencies, extraTaskDependencies, wouldCreateDependencyCycle } from './mindmap.js';
import { renderWeather, loadWeather } from './weather.js';
import { mergeProjectDocument } from './project-document.js';
import * as Cloud from './cloud.js';
const paths={grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',tasks:'M9 5h11 M9 12h11 M9 19h11 M3 5l1 1 2-3 M3 12l1 1 2-3 M3 19l1 1 2-3',board:'M3 4h18v16H3z M9 4v16 M15 4v16',calendar:'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4',users:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 3a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-3.9 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',wallet:'M20 8V5H4a2 2 0 0 1 0-4h14v4 M4 5v15h17V8H4 M17 12h4v4h-4z',box:'M21 8l-9 5-9-5 M12 13v9 M3 8V5l9-4 9 4v14l-9 4-9-4z M7 3l10 5',chart:'M3 3v18h18 M7 16v-5 M12 16V7 M17 16V4',file:'M14 2H4v20h16V8z M14 2v6h6 M8 13h8 M8 17h5',flag:'M4 22V3 M4 4c5-4 9 4 15 0v10c-6 4-10-4-15 0',settings:'M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',search:'M21 21l-6-6 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',chevron:'M9 5l7 7-7 7',down:'M6 9l6 6 6-6',plus:'M12 5v14 M5 12h14',close:'M5 5l14 14 M19 5L5 19',check:'M5 12l4 4L19 6',arrow:'M5 12h14 M13 6l6 6-6 6',location:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',clock:'M12 7v5l3 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',info:'M12 11v6 M12 7h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2 M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',download:'M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5',external:'M14 3h7v7 M21 3L10 14 M10 3H3v18h18v-7',more:'M5 12h.01 M12 12h.01 M19 12h.01',menu:'M3 5h18 M3 12h18 M3 19h18',leaf:'M20 3c-8-1-17 2-17 10a7 7 0 0 0 12 5c5-5 5-15 5-15z M5 20L16 9',tool:'M14 6a5 5 0 0 0-6 6l-6 6 4 4 6-6a5 5 0 0 0 6-6l-3 3-4-4z',book:'M12 4v17 M12 4C8 2 4 2 2 3v17c4-1 7-1 10 1 3-2 6-2 10-1V3c-2-1-6-1-10 1',heart:'M20 4c-3-2-6 0-8 2-2-2-5-4-8-2-7 5 4 13 8 17 4-4 15-12 8-17z',camera:'M8 5l2-3h4l2 3h5v16H3V5z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',truck:'M1 5h13v12H1z M14 10h5l4 5v2h-9 M8 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M21 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0',coffee:'M4 4h12v13a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z M16 5h3a3 3 0 0 1 0 6h-3',activity:'M2 12h5l3-9 4 18 3-9h5',lock:'M5 10h14v12H5z M8 10V6a4 4 0 1 1 8 0v4',database:'M21 5c0 2-4 4-9 4S3 7 3 5s4-4 9-4 9 2 9 4z M3 5v14c0 2 4 4 9 4s9-2 9-4V5 M3 12c0 2 4 4 9 4s9-2 9-4',logout:'M9 4H3v16h6 M12 12h9 M17 8l4 4-4 4'};
const icon=(name,cls='')=>`<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]||paths.file}"/></svg>`;
const esc=(v)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>v===null||v===undefined?'ยังไม่ระบุ':Number(v).toLocaleString('th-TH',{maximumFractionDigits:2});
const num=v=>v===null||v===undefined?'—':Number(v).toLocaleString('th-TH');
const safeURL=v=>{try{const u=new URL(v);return ['http:','https:'].includes(u.protocol)?esc(u.href):'#';}catch{return '#';}};
const date=v=>{if(!v)return 'ยังไม่กำหนด';const d=new Date(v+'T12:00:00');return Number.isNaN(+d)?esc(v):new Intl.DateTimeFormat('th-TH',{day:'numeric',month:'short'}).format(d)};
const statuses={todo:['ยังไม่เริ่ม','gray'],progress:['กำลังทำ','blue'],review:['รอตรวจรับ','amber'],done:['เสร็จแล้ว','green'],cancel:['ยกเลิก','red']};
const roles={owner:'เจ้าของระบบ',lead:'ผู้รับผิดชอบโครงการ',secretary:'เลขานุการ',member:'สมาชิก',viewer:'ผู้สังเกตการณ์',advisor:'อาจารย์ที่ปรึกษา'};
const statusPill=s=>`<span class="pill ${statuses[s]?.[1]||'gray'}">${statuses[s]?.[0]||esc(s)}</span>`;
let data,route='overview',taskView='list',taskPage=0,query='',departmentFilter='',budgetCategoryFilter='',budgetShowCancelled=false,statusFilter='',phaseFilter='',overviewTab='all',showArchive=false,connected=false,modalContext=null,calendarMonth=new Date(2026,9,1),toastTimer,keepFilters=false;
let lastSyncAt=null,lastSyncMs=null,lastSyncError='';
let tasksBucket='pending',taskSort='date',taskFocus='',taskDueFilter='';
let pendingTaskDrilldown=false;
// Every dashboard count drills into the same real task population.
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-action="task-focus"],[data-action="task-day"],[data-action="task-status"],[data-action="task-focus-clear"]');if(!button)return;
  if(button.dataset.action==='task-focus-clear'){taskFocus='';taskDueFilter='';taskPage=0;flowPage=0;render();return;}
  if(route!=='tasks'){departmentFilter='';query='';phaseFilter='';showArchive=false;taskFocus='';statusFilter='';}
  if(button.dataset.action==='task-day'){taskDueFilter=button.dataset.date;}
  else {taskFocus=button.dataset.focus||'';taskDueFilter='';statusFilter=button.dataset.status||'';}
  tasksBucket=taskDueFilter?'all':statusFilter==='done'?'done':statusFilter==='cancel'?'all':'pending';
  taskPage=0;flowPage=0;taskView='list';pendingTaskDrilldown=true;go('tasks',true);
});
function inspectWorkload(event){
  const button=event.target.closest('.workload-cell');if(!button)return;
  const output=button.closest('.task-workload')?.querySelector('.workload-inspector');
  if(output)output.textContent=button.getAttribute('aria-label')+(button.dataset.names?' · '+button.dataset.names:'');
}
document.addEventListener('mouseover',inspectWorkload);
document.addEventListener('focusin',inspectWorkload);
let flowPage=0,flowZoom=1,flowExpanded=new Set(),evaluationView='sroi',aarView='all',bookStep='title',bookLocal=null,bookVersion=null,bookDirty=false,bookBusy=false,bookRevision=0;
let summaryStep='cover',summaryLocal=null,summaryVersion=null,summaryDirty=false,summaryBusy=false,summaryRevision=0;
let signingBook='proposal',signaturePad=null;
let calendarView='week',calendarWeekStart=firstScheduleDate,documentImportAttempted=false,aarSeed=null;
let planView='overview',planDepartment='',planStage='now',planMapMode='flow',planMapFilter='all',planMapQuery='',planMapAllCanvas=false,weatherState={status:'idle'};
const localProfileKey='rsa46-local-profile';
const alertReadKey=()=>`rsa46-alerts-read:${Cloud.active()?Cloud.profile()?.id:'local'}`;
const readAlerts=()=>{try{return new Set(JSON.parse(localStorage.getItem(alertReadKey())||'[]'));}catch{return new Set();}};
const personInfo=()=>{if(Cloud.active()){const p=Cloud.profile();return {...p,online:true,roleLabel:roles[p.role]||p.role};}let name='ผู้ดูแลในเครื่อง';try{name=localStorage.getItem(localProfileKey)||name;}catch{}return {id:'local',email:'',role:'owner',roleLabel:'ผู้ดูแลในเครื่อง',name,online:false};};
const canSpend=()=>!Cloud.active()||['owner','lead'].includes(Cloud.profile()?.role);
const canPlanBudget=()=>!Cloud.active()||['owner','lead'].includes(Cloud.profile()?.role);
const $=s=>document.querySelector(s);
const dept=id=>data.departments.find(d=>d.id===id);
const deptName=id=>dept(id)?.name||'ยังไม่ระบุฝ่าย';
const activeDepartments=()=>data.departments.filter(d=>!d.archived);
const departmentLabel=name=>name==='ส่วนกลาง'||String(name).startsWith('ฝ่าย')?name:'ฝ่าย'+(/^[A-Za-z]/.test(String(name))?' ':'')+name;
const canManageDepartments=()=>!Cloud.active()||Cloud.profile()?.role==='owner';
const member=id=>data.members.find(m=>m.id===id||m.name===id);
const ownerName=id=>member(id)?.name||id||'ยังไม่มอบหมาย';
const deptIcon=name=>({'ส่วนกลาง':'grid','ก่อสร้าง':'tool','ศิลป์':'leaf','วิชาการ':'book','ครัวและสวัสดิการ':'heart','PR และชุมชนสัมพันธ์':'camera','บำเพ็ญ':'leaf'}[name]||'users');
const activeTasks=()=>data.tasks.filter(t=>!t.archived);
const completed=()=>activeTasks().filter(t=>t.status==='done').length;
const activeDecisions=()=>data.decisions.filter(d=>d.status!=='resolved');
const todayISO=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),4200)}
const browserFetch=window.fetch.bind(window);
async function fetch(input,init){
  if(Cloud.active()&&input==='/api/book/export'){
    const authorization=await Cloud.authorizationHeader();
    return browserFetch('/api/book/cloud-export',{...init,headers:{...init?.headers,...authorization}});
  }
  if(Cloud.active()&&input==='/api/book/photos'){
    try{const record=await Cloud.uploadPhoto(init.body,init.headers?.['X-File-Name']);return new Response(JSON.stringify({record}),{status:201,headers:{'Content-Type':'application/json'}});}
    catch(error){return new Response(JSON.stringify({error:error.message}),{status:error.status||400,headers:{'Content-Type':'application/json'}});}
  }
  return browserFetch(input,init);
}
async function api(path,options={}){if(Cloud.configured()&&(/^\/api\/state$|^\/api\/records\/|^\/api\/comments$|^\/api\/notes\/.*\/action$|^\/api\/budget\/(?:categories\/rename|allocate)$|^\/api\/bill-groups\/manage$/.test(path)))return Cloud.api(path,options,data);const res=await fetch(path,{...options,headers:{'Content-Type':'application/json',...options.headers}});let body;try{body=await res.json()}catch{body={error:`เซิร์ฟเวอร์ส่งข้อมูลที่อ่านไม่ได้ (HTTP ${res.status}) กรุณาโหลดหน้าใหม่แล้วลองอีกครั้ง`}}if(!res.ok){const e=new Error(body.error||'ไม่สามารถบันทึกได้');e.status=res.status;throw e}return body}
async function refreshOnce(){data=await api('/api/state');const focus=document.activeElement;const draft=focus?.matches('#global-search input, #filter-search')?{selector:focus.id?'#'+focus.id:'#global-search input',value:focus.value,start:focus.selectionStart,end:focus.selectionEnd}:null;if(!(route==='proposal'&&(bookDirty||bookBusy))&&!(route==='summary'&&(summaryDirty||summaryBusy))&&!signaturePad?.image())render();if(draft){const input=$(draft.selector);if(input){input.value=draft.value;input.focus();input.setSelectionRange(draft.start,draft.end);}}if(modalContext?.kind==='tasks'&&modalContext.id&&$('#editor').open){const c=$('#comments-list');if(c)c.innerHTML=commentsMarkup(modalContext.id);const h=$('#task-history');if(h)h.innerHTML=data.activity.filter(a=>a.recordId===modalContext.id).slice(-6).reverse().map(activityMarkup).join('')||'<p class="text-muted">ยังไม่มีการแก้ไขในรุ่นทดลองนี้</p>';}}
const refresh=coalesceRefresh(async()=>{const started=performance.now();try{await refreshOnce();lastSyncAt=new Date();lastSyncMs=Math.round(performance.now()-started);lastSyncError='';}catch(error){lastSyncError=error.message;throw error;}if(route==='settings'&&Cloud.profile()?.role==='owner')render();});
// Realtime is only an invalidation signal. Rebuilding the entire app on every
// change destroys in-progress forms and the signature canvas.
let remoteChangesPending=false;
function updateLiveStatus(){const label=$('.live-label');if(!label)return;label.classList.toggle('offline',!connected);label.setAttribute('role','button');label.setAttribute('tabindex','0');label.setAttribute('aria-label',remoteChangesPending?'มีข้อมูลใหม่ กดเพื่อโหลดเมื่อบันทึกงานแล้ว':'ตรวจสอบข้อมูลล่าสุด');label.title=remoteChangesPending?'มีข้อมูลใหม่ · บันทึกงานที่กำลังทำก่อนกดโหลด':'กดเพื่อตรวจสอบข้อมูลล่าสุด';label.style.cursor='pointer';label.innerHTML=`<span class="live-dot"></span>${remoteChangesPending?'มีข้อมูลใหม่ · กดเพื่อโหลด':connected?'เชื่อมต่อแล้ว':'กำลังเชื่อมต่อ'}`;}
function markRemoteChanges(){remoteChangesPending=true;updateLiveStatus();}
async function loadRemoteChanges(){if(bookDirty||bookBusy||summaryDirty||summaryBusy||signaturePad?.image()||document.querySelector('dialog[open]')){toast('บันทึกงานหรือลายเซ็นที่กำลังทำก่อนโหลดข้อมูลใหม่');return;}try{await refresh();remoteChangesPending=false;updateLiveStatus();}catch(error){toast('โหลดข้อมูลล่าสุดไม่สำเร็จ: '+error.message);}}
document.addEventListener('click',event=>{if(event.target.closest('.live-label'))loadRemoteChanges();});
document.addEventListener('keydown',event=>{if(event.target.closest('.live-label')&&['Enter',' '].includes(event.key)){event.preventDefault();loadRemoteChanges();}});
function go(next,preserve=false){keepFilters=preserve;if(location.hash==='#'+next){route=next;render();keepFilters=false}else location.hash=next;}
const navItems=[['overview','grid','ภาพรวม'],['inbox','bell','กล่องงานของฉัน'],['tasks','tasks','งานทั้งหมด'],['timeline','calendar','ปฏิทิน & แผนงาน'],['departments','users','ฝ่าย & ทีมงาน'],['budget','wallet','งบประมาณ'],['materials','box','วัสดุ & อุปกรณ์'],['metrics','chart','SROI & Low Carbon'],['notes','book','บันทึก AAR'],['decisions','flag','ประเด็นรอตัดสินใจ'],['proposal','book','เล่มเสนอโครงการ'],['summary','book','เล่มสรุปโครงการ'],['signing','check','หน้าลงนาม'],['documents','file','เอกสารโครงการ'],['profile','users','โปรไฟล์ของฉัน'],['settings','settings','ระบบ & การเชื่อมต่อ']];
const advisorRoutes=new Set(['inbox','proposal','summary','signing','budget','profile','settings']);
navItems.splice(navItems.findIndex(item=>item[0]==='timeline'),0,['planning','flag','แผนงานของฝ่าย']);
const isAdvisor=()=>Cloud.active()&&Cloud.profile()?.role==='advisor';
const isSharedMember=()=>Cloud.active()&&Cloud.profile()?.role==='member';
const secretaryCan=scope=>!Cloud.active()||Cloud.profile()?.role!=='secretary'||Boolean(data?.members?.find(item=>item.id===Cloud.profile()?.id)?.permissions?.[scope]);
const canManageTasks=()=>!Cloud.active()||['owner','lead'].includes(Cloud.profile()?.role)||Cloud.profile()?.role==='secretary'&&secretaryCan('tasks');
function nav(){return navItems.filter(([id])=>(!isAdvisor()||advisorRoutes.has(id))&&(!isSharedMember()||['overview','profile','settings'].includes(id))).map(([id,i,title])=>`${id==='budget'?'<div class="nav-separator"></div><div class="nav-label">PROJECT RESOURCES</div>':''}${id==='settings'?'<div class="nav-separator"></div>':''}<a href="#${id}" class="${route===id?'active':''}" ${route===id?'aria-current="page"':''}>${icon(i)}<span>${title}</span>${id==='tasks'?`<span class="nav-count">${activeTasks().length}</span>`:id==='decisions'?`<span class="nav-count">${activeDecisions().length}</span>`:''}</a>`).join('')}
function shell(content){return `<div class="shell"><div class="mobile-shade" data-action="menu"></div><aside class="sidebar"><a class="brand" href="#overview"><span class="brand-mark">r.</span><div><div class="brand-name">R-SA <span>46</span></div><small>SCIENCE FOR COMMUNITY</small></div></a><div class="workspace-selector"><span class="workspace-icon">${icon('leaf')}</span><div><strong>ค่ายอาสาวิทยาศาสตร์</strong><small>Project workspace · 2569</small></div></div><div class="nav-label">WORKSPACE</div><nav class="nav">${nav()}</nav><div class="sidebar-bottom"><div class="sidebar-note"><strong>ทุกฝ่าย ในพื้นที่เดียวกัน</strong><br>เชื่อมงาน ผู้คน และสิ่งที่เราส่งต่อให้ชุมชน</div><div class="profile"><span class="avatar">RS</span><div><strong>ผู้ดูแลในเครื่อง</strong><small>รุ่นทดลอง · ยังไม่มีบัญชีทีม</small></div>${icon('lock')}</div></div></aside><div class="main-shell"><header class="topbar"><div class="breadcrumb"><button class="icon-button menu-button" data-action="menu" aria-label="เปิดเมนู">${icon('menu')}</button><span>Workspace</span>${icon('chevron')}<strong>R-SA Sci 46</strong></div><div class="top-actions"><form class="search" id="global-search">${icon('search')}<input aria-label="ค้นหางานทั้งโครงการ" name="search" placeholder="ค้นหางานในโครงการ…" value="${esc(query)}"><kbd>⌘ K</kbd></form><span class="live-label ${connected?'':'offline'}"><span class="live-dot"></span>${connected?'เชื่อมต่อในเครื่อง':'กำลังเชื่อมต่อ'}</span><div class="vertical-rule"></div><button class="icon-button" data-action="notifications" aria-label="ดูประเด็นที่ต้องจัดการ">${icon('bell')}</button><span class="avatar">RS</span></div></header><main id="main" class="main" tabindex="-1">${content}<div class="bottom-note"><span>R-SA Sci 46 · ค่ายอาสาพัฒนาวิทยาศาสตร์เพื่อชนบท ครั้งที่ 46</span><a href="#settings">รุ่นทดลองในเครื่อง · ข้อมูลตั้งต้น 30 ก.ย. 2569</a></div></main></div></div>`}
function heading(title,subtitle,actions='',eyebrow='R-SA SCI 46'){return `<div class="page-heading"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p class="subtitle">${subtitle}</p></div><div class="heading-actions">${actions}</div></div>`}
function addButton(kind,label='เพิ่มรายการ'){return `<button class="btn primary" data-action="new" data-kind="${kind}">${icon('plus')}${label}</button>`}
function notice(text,action='decisions',label='ตรวจสอบข้อมูล'){return `<div class="notice">${icon('info')}<div class="notice-copy">${text}</div>${action?`<a href="#${action}">${label}</a>`:''}</div>`}
function stat(label,value,foot,i,primary=false){return `<article class="stat ${primary?'primary-stat':''}"><div class="stat-label">${label}<span class="stat-icon">${icon(i)}</span></div><div class="stat-value">${value}</div><div class="stat-foot">${foot}</div></article>`}
function taskRow(t){return `<div class="task-list-row" role="button" tabindex="0" data-action="edit" data-kind="tasks" data-id="${esc(t.id)}"><span class="task-check">${t.status==='done'?icon('check'):''}</span><div class="task-list-copy"><strong>${esc(t.title)}</strong><small>${esc(deptName(t.department))} · ${esc(t.phase||'ยังไม่ระบุช่วง')}</small></div>${t.blocked?'<span class="pill red">ติดปัญหา</span>':statusPill(t.status)}<span class="date-muted">${date(t.due)}</span><span class="mini-avatar" title="${esc(ownerName(t.owner))}">${t.owner?esc(ownerName(t.owner).slice(0,1)):'?'}</span></div>`}
function overview(){return renderProjectOverview(data,{today:todayISO(),period:proposalPayload(getProposalDraft(data))._rsa,tab:overviewTab,heading,icon,date,money,ownerName,deptName,statusPill,canCreate:canManageTasks()});}
function filteredTasks(ignoreDue=false){return data.tasks.filter(t=>showArchive?true:!t.archived).filter(t=>(!departmentFilter||t.department===departmentFilter)&&(!statusFilter||t.status===statusFilter)&&(!phaseFilter||t.phase===phaseFilter)&&(!taskFocus||taskMatchesFocus(t,taskFocus,todayISO()))&&(ignoreDue||!taskDueFilter||t.due===taskDueFilter)&&(!query||[t.title,deptName(t.department),t.description,ownerName(t.owner)].join(' ').toLowerCase().includes(query.toLowerCase())))}
function deptOptions(selected='',all=true){return `${all?'<option value="">ทุกฝ่าย</option>':'<option value="">ยังไม่ระบุฝ่าย</option>'}${activeDepartments().map(d=>`<option value="${esc(d.id)}" ${selected===d.id?'selected':''}>${esc(d.name)}</option>`).join('')}`}
function options(values,selected,emptyLabel){if(selected&&!values.some(v=>(Array.isArray(v)?v[0]:v)===selected))values=[...values,[selected,selected]];return `${emptyLabel?`<option value="">${emptyLabel}</option>`:''}${values.map(v=>{const [value,label]=Array.isArray(v)?v:[v,v];return `<option value="${esc(value)}" ${selected===value?'selected':''}>${esc(label)}</option>`}).join('')}`}
function filters(kind='tasks'){const categoryChoices=[...new Set(data.budget.map(row=>budgetCategory(row.category)).filter(Boolean))].map(name=>[name,name]);if(data.budget.some(row=>!budgetCategory(row.category)))categoryChoices.push([BUDGET_UNCATEGORIZED,'ยังไม่ระบุหมวด']);const selector=kind==='budget'?`<select id="filter-budget-category" aria-label="กรองตามหมวดงบ">${options(categoryChoices,budgetCategoryFilter,'ทุกหมวดงบ')}</select>`:`<select id="filter-department" aria-label="กรองตามฝ่าย">${deptOptions(departmentFilter)}</select>`;return `<div class="filters"><input id="filter-search" aria-label="ค้นหารายการ" placeholder="${kind==='tasks'?'ค้นหางาน…':'ค้นหารายการ…'}" value="${esc(query)}">${selector}${kind==='tasks'?`<select id="filter-status" aria-label="กรองสถานะ">${options(Object.entries(statuses).map(([k,v])=>[k,v[0]]),statusFilter,'ทุกสถานะ')}</select><select id="filter-phase" aria-label="กรองช่วงงาน">${options(phaseOptions(),phaseFilter,'ทุกช่วง')}</select>`:''}</div>`}
function taskCard(t){return `<button class="task-card" data-action="edit" data-kind="tasks" data-id="${esc(t.id)}"><div class="card-top"><span class="pill ${t.department===data.departments[0]?.id?'purple':'green'}">${esc(deptName(t.department))}</span>${priorityBadge(t)}${t.blocked?'<span class="pill red">ติดปัญหา</span>':''}</div><h3>${esc(t.title)}</h3><div class="card-meta"><span>${date(t.due)}</span><span>${t.owner?esc(ownerName(t.owner)):'ยังไม่มอบหมาย'}</span></div></button>`}
function tasksPage(){
  const scope=filteredTasks(),ts=sortTasks(taskBucket(scope,tasksBucket),taskSort);
  taskPage=Math.min(taskPage,Math.max(0,Math.ceil(ts.length/20)-1));
  const tabs=[['pending','งานค้าง'],['done','เสร็จแล้ว'],['all','ทั้งหมด']];
  const counts=Object.fromEntries(tabs.map(([key])=>[key,taskBucket(scope,key).length]));
  const content=taskView==='flow'?renderTaskFlow(ts,data,{page:flowPage,zoom:flowZoom,expanded:flowExpanded},{esc,icon,statusPill,ownerName,date}):taskView==='board'?
    `<div class="kanban">${['todo','progress','review','done',...(ts.some(t=>t.status==='cancel')?['cancel']:[])].filter(status=>tasksBucket==='done'?status==='done':tasksBucket==='pending'?!['done','cancel'].includes(status):true).map(status=>{const rows=ts.filter(task=>task.status===status);return `<section class="kanban-col"><div class="column-title ${status}"><span></span>${statuses[status][0]}<small>${rows.length}</small></div>${rows.map(taskCard).join('')||'<div class="empty-column">ไม่มีงานในสถานะนี้</div>'}</section>`;}).join('')}</div>`:
    `<section class="panel task-register"><div class="table-wrap"><table><thead><tr><th>งาน / สิ่งที่ต้องส่งมอบ</th><th>ฝ่าย</th><th><button data-action="task-sort" data-value="priority">ความสำคัญ ${taskSort==='priority'?'↓':''}</button></th><th><button data-action="task-sort" data-value="status">สถานะ ${taskSort==='status'?'↓':''}</button></th><th>ผู้รับผิดชอบ</th><th><button data-action="task-sort" data-value="date">กำหนดส่ง ${taskSort==='date'?'↑':''}</button></th></tr></thead><tbody>${ts.slice(taskPage*20,taskPage*20+20).map(task=>`<tr class="table-row" tabindex="0" role="button" data-action="edit" data-kind="tasks" data-id="${esc(task.id)}"><td class="wrap task-title">${esc(task.title)} ${task.archived?'<span class="pill gray">ประวัติ</span>':''}</td><td data-label="ฝ่าย">${esc(deptName(task.department))}</td><td data-label="ความสำคัญ">${priorityBadge(task)}</td><td data-label="สถานะ">${statusPill(task.status)} ${task.blocked?'<span class="pill red">ติดปัญหา</span>':''}</td><td class="task-owner" data-label="รับผิดชอบ">${esc(ownerName(task.owner))}</td><td data-label="กำหนดส่ง">${date(task.due)}</td></tr>`).join('')||'<tr><td colspan="6">ไม่มีงานในกลุ่มนี้</td></tr>'}</tbody></table></div><div class="panel-head"><span class="text-muted">หน้า ${taskPage+1} / ${Math.max(1,Math.ceil(ts.length/20))}</span><div class="filters"><button class="btn compact" data-action="task-page" data-value="-1" ${taskPage===0?'disabled':''}>ก่อนหน้า</button><button class="btn compact" data-action="task-page" data-value="1" ${(taskPage+1)*20>=ts.length?'disabled':''}>ถัดไป</button></div></div></section>`;
  return heading('งานทั้งหมด','เริ่มจากงานค้าง แล้วดูวันส่ง ความสำคัญ และสถานะของแต่ละงาน',addButton('tasks','สร้างงาน'),'WORKPLAN')+
    renderTaskWorkload(filteredTasks(true),{title:'ภาระงานตามวันส่ง',today:todayISO(),selectedDate:taskDueFilter})+
    ((taskFocus||taskDueFilter)?`<div class="task-focus-chip"><span>${esc(taskFocus?focusLabels[taskFocus]||'งานค้าง':'งานครบกำหนด')} ${taskDueFilter?date(taskDueFilter):''} · ${ts.length} งาน</span><button type="button" data-action="task-focus-clear">ล้างตัวกรองนี้ ×</button></div>`:'')+
    `<div class="task-buckets">${tabs.map(([key,label])=>`<button class="task-bucket ${tasksBucket===key?'active':''}" data-action="task-bucket" data-value="${key}">${label}<small>${counts[key]}</small></button>`).join('')}</div><div class="toolbar">${filters()}<div class="task-list-utility"><select id="task-sort" class="task-sort-select" aria-label="เรียงงาน"><option value="date" ${taskSort==='date'?'selected':''}>กำหนดส่ง · ใกล้ก่อน</option><option value="priority" ${taskSort==='priority'?'selected':''}>ความสำคัญ · สูงก่อน</option><option value="status" ${taskSort==='status'?'selected':''}>สถานะ · รอเริ่ม → เสร็จ</option></select><div class="view-switch">${[['list','tasks','รายการ'],['board','board','บอร์ด'],['flow','grid','บล็อกงาน']].map(([value,symbol,label])=>`<button class="${taskView===value?'active':''}" data-action="task-view" data-value="${value}">${icon(symbol)}${label}</button>`).join('')}</div></div></div><div class="toolbar"><span class="text-muted">แสดง ${ts.length} งาน</span><label class="form-check"><input type="checkbox" id="archive-toggle" ${showArchive?'checked':''}> รวมงานประวัติ</label></div>`+content;
}
function departmentsPage(){return heading('หลายฝ่าย เป้าหมายเดียวกัน',`${activeDepartments().length} ฝ่ายที่ใช้งาน · เพิ่ม แก้ไข หรือพักฝ่ายได้ตามงานจริง`,canManageDepartments()?addButton('departments','เพิ่มฝ่าย'):'','OUR TEAM')+`<div class="department-cards">${activeDepartments().map(d=>{const ts=activeTasks().filter(t=>t.department===d.id),done=ts.filter(t=>t.status==='done').length;return `<section class="panel team-card"><div class="team-card-head"><span class="department-icon">${icon(deptIcon(d.name))}</span><div><h3>${esc(departmentLabel(d.name))}</h3><span class="pill ${d.confirmed?'green':'amber'}">${d.confirmed?'ยืนยันทีมแล้ว':'รอยืนยัน'}</span></div>${canManageDepartments()?`<button type="button" class="btn compact department-edit" data-action="edit" data-kind="departments" data-id="${esc(d.id)}">แก้ไขฝ่าย</button>`:""}</div><p>${esc(d.scope)}</p><div class="team-card-footer"><span>หัวหน้า: ${esc(d.lead||'ยังไม่กำหนด')}</span><span>${done}/${ts.length} งาน</span></div><div class="progress-track"><div class="progress-fill" style="width:${ts.length?done/ts.length*100:0}%"></div></div><div class="team-card-footer"><span class="text-muted">${data.members.filter(m=>m.department===d.id).length} สมาชิกที่บันทึก</span><a class="inline-link" href="#tasks" data-action="department-tasks" data-id="${esc(d.id)}">ดูงานของฝ่าย ${icon('chevron')}</a></div></section>`}).join('')}</div>${data.departments.some(d=>d.archived)?`<details class="panel section-gap department-archive"><summary>ฝ่ายที่รวมแล้วหรือพักใช้งาน ${data.departments.filter(d=>d.archived).length} ฝ่าย</summary><div>${data.departments.filter(d=>d.archived).map(d=>`<div class="archived-department"><span>${esc(departmentLabel(d.name))}${d.mergedInto?` · รวมกับ ${esc(departmentLabel(deptName(d.mergedInto)))}`:""}</span>${canManageDepartments()?`<button type="button" class="btn compact" data-action="edit" data-kind="departments" data-id="${esc(d.id)}">ดู / คืนค่า</button>`:""}</div>`).join("")}</div></details>`:""}<section class="panel section-gap"><div class="panel-head"><div><h2>สมาชิกในแผนงาน</h2><small>จะเพิ่มสมาชิกและกำหนดฝ่ายหลังเข้าสู่ระบบออนไลน์</small></div><a href="#settings" class="btn ghost">ดูแผนเปิดบัญชี</a></div>${data.members.length?`<div class="table-wrap"><table><thead><tr><th>ชื่อ</th><th>ฝ่าย</th><th>บทบาทที่วางแผน</th><th>อีเมล</th></tr></thead><tbody>${data.members.map(m=>`<tr class="table-row" tabindex="0" role="button" data-action="edit" data-kind="members" data-id="${esc(m.id)}"><td>${esc(m.name)}</td><td>${esc(deptName(m.department))}</td><td>${esc(roles[m.role]||m.role)}</td><td>${esc(m.email)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty-state">ยังไม่มีสมาชิกที่เข้าสู่ระบบ · เจ้าของจะเชิญทีมและกำหนดฝ่ายภายหลัง</div>'}</section>`}
function empty(i,title,desc,kind,label){return `<div class="empty-state">${icon(i)}<h3>${title}</h3><p>${desc}</p>${kind?addButton(kind,label):''}</div>`}
function budgetPage(){return (isAdvisor()?notice('มุมมองอาจารย์แสดงงบแผนเดิมและยอดใช้จริงเท่านั้น ยังไม่รวมยอดถัวงบ · ไม่สามารถแก้ไขรายการหรือเปิดภาพบิล',null):'')+renderFinance(data,{view:financeView,expenseFilters,categoryFilter:budgetCategoryFilter,query,showCancelled:budgetShowCancelled,heading,addButton,filters,icon,canSpend:canSpend(),canPlanBudget:canPlanBudget(),canViewReceipts:!isAdvisor(),canExport:!isAdvisor(),limitedBudget:isAdvisor()});}
function materialsPage(){const rows=data.materials.filter(r=>(!departmentFilter||r.department===departmentFilter)&&(!query||[r.title,r.location,r.notes].join(' ').includes(query)));return heading('ของพร้อม คนพร้อม งานเดิน','ตรวจจำนวน รับเข้า ใช้ไป และคืนอุปกรณ์ พร้อมระบุจุดเก็บ',`${addButton('materials','เพิ่มวัสดุ')}<a class="btn" href="/api/export?kind=materials" download>${icon('download')}CSV</a>`,'MATERIALS & LOGISTICS')+`<div class="summary-grid">${stat('รายการวัสดุทั้งหมด',data.materials.length,'อ้างอิงข้อมูลตั้งต้นในเว็บ','box',true)}${stat('รายการพร้อมใช้',data.materials.filter(r=>r.status==='พร้อมใช้').length,'ตรวจตามสถานะที่ทีมบันทึก','check')}${stat('ของยืมที่ต้องติดตาม',data.materials.filter(r=>r.method==='ยืม'&&r.status!=='คืนแล้ว').length,'บันทึกการคืนก่อนปิดค่าย','truck')}</div><div class="toolbar">${filters('materials')}<span class="text-muted">${rows.length} รายการ</span></div><section class="panel"><div class="table-wrap"><table><thead><tr><th>วัสดุ / อุปกรณ์</th><th>ฝ่าย</th><th>ต้องการ</th><th>รับแล้ว</th><th>ใช้แล้ว</th><th>คืนแล้ว</th><th>จุดเก็บ</th><th>สถานะ</th></tr></thead><tbody>${rows.map(r=>`<tr class="table-row" tabindex="0" role="button" data-action="edit" data-kind="materials" data-id="${esc(r.id)}"><td class="wrap">${esc(r.title)}<div class="tag-note">${esc(r.method)}</div></td><td>${esc(deptName(r.department))}</td><td>${num(r.required)} ${esc(r.unit)}</td><td>${num(r.received)}</td><td>${num(r.used)}</td><td>${num(r.returned)}</td><td>${esc(r.location||'ยังไม่ระบุ')}</td><td><span class="pill ${r.status==='พร้อมใช้'?'green':'amber'}">${esc(r.status)}</span></td></tr>`).join('')}</tbody></table></div></section><div class="preview-banner">เครื่องหมาย — หมายถึงยังไม่มีข้อมูล ไม่ได้หมายถึงศูนย์ · ของยืมที่แจกภายในค่ายยังถือเป็นของค่าย</div>`}
function timelinePage(){const period=proposalPayload(getProposalDraft(data))._rsa;return renderCalendar(data,{view:calendarView,weekStart:calendarWeekStart,month:calendarMonth,campStart:period.campStart||firstScheduleDate,campEnd:period.campEnd||'2026-11-03',heading,addButton,icon})+renderWeather(weatherState,data.tasks,period);}
function metricsPage(){return heading('เก็บหลักฐานของการเปลี่ยนแปลง','KPI · SROI · Low Carbon · ตั้งเป้าหมายก่อนเก็บผลจริง',addButton('metrics','เพิ่มตัวชี้วัด'),'OUTCOMES & EVIDENCE')+notice('ยังไม่ได้นำเข้ารายการตัวชี้วัด เนื่องจากโควตาการอ่านฐานข้อมูลหมด','', '')+`<div class="summary-grid">${stat('ผู้เข้าร่วมตามเอกสาร',121,'เป็นจำนวนตามแผน ยังไม่ใช่ผู้เข้าร่วมจริง','users',true)}${stat('เป้าหมายงานสำเร็จ','≥80<small>%</small>','เป้าหมายใน DOCX ยังไม่มีผลจริง','chart')}${stat('เป้าหมายความพึงพอใจ','≥4<small>/ 5</small>','เป้าหมายใน DOCX ยังไม่มีผลจริง','heart')}</div><section class="panel"><div class="panel-head"><h2>ตัวชี้วัดที่ทีมบันทึก</h2><span class="text-muted">${data.metrics.length} รายการ</span></div>${data.metrics.length?`<div class="table-wrap"><table><thead><tr><th>ตัวชี้วัด</th><th>ประเภท</th><th>Baseline</th><th>เป้าหมาย</th><th>ผลจริง</th><th>สถานะ</th></tr></thead><tbody>${data.metrics.map(m=>`<tr class="table-row" tabindex="0" role="button" data-action="edit" data-kind="metrics" data-id="${esc(m.id)}"><td class="wrap">${esc(m.title)}<div class="tag-note">${esc(m.unit)}</div></td><td>${esc(m.category)}</td><td>${num(m.baseline)}</td><td>${num(m.target)}</td><td>${num(m.actual)}</td><td><span class="pill green">${esc(m.status)}</span></td></tr>`).join('')}</tbody></table></div>`:empty('chart','เริ่มจากนิยาม แล้วจึงวัดผล','ระบุหน่วย วิธีเก็บ เจ้าของข้อมูล และหลักฐาน ช่องที่ยังไม่ทราบควรเว้นว่าง ไม่ใส่ศูนย์แทน','metrics','สร้างตัวชี้วัดแรก')}</section><div class="two-columns section-gap"><section class="panel"><div class="panel-head"><h2>หลักฐานการส่งมอบ</h2></div><div class="panel-body report-copy">ภาพก่อน–หลัง · Checklist งาน · ผลการตรวจรับ · การรับรองจากผู้แทนโรงเรียน<br>เชื่อมหลักฐานไว้กับงานที่เกี่ยวข้องก่อนตั้งสถานะเสร็จ</div></section><section class="panel"><div class="panel-head"><h2>สิ่งที่ติดตามต่อหลังค่าย</h2></div><div class="panel-body report-copy">การใช้งานสื่อวิทยาศาสตร์ แปลงผัก และพื้นที่ที่ปรับปรุง · ผลลัพธ์สำหรับ SROI · บันทึกขยะอาหารและเชื้อเพลิง</div></section></div>`}
function notesPage(){return renderAAR(data,aarView,{heading,addButton,icon,esc,date,deptName,ownerName,statusPill,empty});}
function decisionsPage(){return heading('คุยให้ชัด แล้วเดินหน้าต่อ','ประเด็นจากแหล่งข้อมูลที่ยังไม่ตรงกัน และข้อขัดข้องที่ต้องตัดสินใจ',addButton('decisions','เพิ่มประเด็น'),'DECISIONS & RISKS')+data.decisions.map(d=>`<section class="panel decision-card ${d.status==='resolved'?'resolved':''}"><div class="decision-top"><h3>${esc(d.title)}</h3><span class="pill ${d.status==='resolved'?'green':'amber'}">${d.status==='resolved'?'บันทึกข้อสรุปแล้ว':'รอตัดสินใจ'}</span></div><p>${esc(d.description).replace(/\n/g,'<br>')}</p>${d.resolution?`<div class="mini-callout"><strong>ข้อสรุปที่บันทึก</strong><br>${esc(d.resolution)}</div>`:''}<div class="decision-card-footer"><span class="text-muted">${esc(d.owner||'ยังไม่ระบุผู้ตัดสินใจ')} · ${date(d.due)}</span><button class="btn compact" data-action="edit" data-kind="decisions" data-id="${esc(d.id)}">${icon('file')}บันทึกข้อสรุป</button></div></section>`).join('')+`<div class="preview-banner">ข้อสรุปเก็บเป็นประวัติการตัดสินใจ ไม่เปลี่ยนวันที่หรืองบในเล่มโดยอัตโนมัติ</div>`}
const sourceLinks=[['เล่มเสนอโครงการ','ข้อมูลโครงการฉบับที่ทีมแก้ไขร่วมกัน','#proposal'],['เล่มสรุปโครงการ','ผลการดำเนินงานและหลักฐานหลังค่าย','#summary']];
const reports=[['pinterest-ux-analysis.md','วิเคราะห์ Pinterest และแนวทาง UX/UI','สิ่งที่เห็นจากภาพอ้างอิง และสิ่งที่นำมาปรับใช้']];
function documentsPage(){
  const sources=sourceLinks.map(([title,desc,url])=>`<article class="document-card">${icon('file')}<div class="doc-content"><h3>${title}</h3><p>${desc}</p></div><a href="${url}" ${url.startsWith('#')?'':'target="_blank" rel="noopener noreferrer"'} aria-label="เปิด ${title}">${icon('external')}</a></article>`).join('');
  const reading=reports.map(([file,title,desc])=>`<article class="document-card">${icon('book')}<div class="doc-content"><h3>${title}</h3><p>${desc}</p></div><a href="/research/${file}" target="_blank" rel="noopener noreferrer" aria-label="อ่าน ${title}">${icon('external')}</a></article>`).join('');
  const budgetRows=(data.budget||[]).filter(row=>row.status!=='ยกเลิก');
  const budgetPlanned=budgetRows.reduce((sum,row)=>sum+(Number(row.planned)||0),0);
  return heading('ความรู้ของค่าย อยู่ใกล้มือ','เล่มโครงการ กำหนดการ และแนวทางออกแบบสำหรับทีม','','PROJECT LIBRARY')+`<div class="two-columns"><section class="panel"><div class="panel-head"><h2>เอกสารที่ใช้งาน</h2></div>${sources}</section><section class="panel"><div class="panel-head"><h2>แนวทางออกแบบ</h2></div>${reading}</section></div><section class="panel section-gap"><div class="panel-head"><h2>ข้อมูลที่นำเข้ามาแล้ว</h2></div><div class="system-list"><p><strong>ฐานข้อมูลหลัก:</strong> งาน ${activeTasks().length} รายการ ฝ่าย ${activeDepartments().length} ฝ่าย และงบ ${budgetRows.length} รายการ ยอดแผน ${budgetPlanned.toLocaleString('th-TH')} บาท ปรับรายการได้ในหน้างบประมาณ</p><p><strong>เล่มโครงการฉบับ 2.2:</strong> นำเข้าเนื้อหา วัตถุประสงค์ ตัวชี้วัด และกำหนดการ 28 ต.ค.–3 พ.ย. 2569 โดยคงงบในเล่มเดิมไว้</p><p><strong>วันจัดค่าย:</strong> 28 ต.ค.–3 พ.ย. 2569 ตรงกับกำหนดการรายวันในเล่ม</p></div></section>`;
}
function settingsPage(){return heading('ระบบที่เตรียมไว้สำหรับทีม','ฐานข้อมูลและบัญชีเจ้าของโครงการ','','SYSTEM & CONNECTIONS')+`<div class="notice muted">${icon('lock')}<span>โหมดท้องถิ่นใช้ SQLite + SSE และเปิดได้เฉพาะเครื่องนี้ ส่วนโปรเจกต์ Supabase แยกไว้สำหรับการทำงานออนไลน์ แต่ยังต้องทดสอบบัญชีสมาชิกและโฮสต์ HTTPS ก่อนเชิญทีม</span></div><section class="panel"><div class="panel-head"><div><h2>ระบบออนไลน์ของทีม</h2><small>Supabase Auth · PostgreSQL · Realtime · private Storage</small></div></div><div class="panel-body"><div class="system-flow"><div class="flow-node">${icon('users')}<strong>บัญชีสมาชิก</strong><small>เจ้าของตรวจและอนุมัติคำขอ</small></div><div class="flow-node">${icon('lock')}<strong>สิทธิ์ตามบทบาท</strong><small>Owner / ผู้รับผิดชอบโครงการ / เลขานุการ / สมาชิก / ผู้สังเกตการณ์ / อาจารย์</small></div><div class="flow-node">${icon('database')}<strong>PostgreSQL</strong><small>งาน งบ AAR และเล่มโครงการ</small></div><div class="flow-node">${icon('activity')}<strong>Realtime + Storage</strong><small>อัปเดตและหลักฐานส่วนตัว</small></div></div><p class="report-copy">ฝ่ายและผู้รับผิดชอบจะกำหนดเมื่อสมาชิกเข้าสู่ระบบแล้ว</p></div></section><div class="two-columns section-gap"><section class="panel"><div class="panel-head"><h2>บนเครื่องนี้</h2></div><div class="system-list"><p>งาน งบ วัสดุ AAR SROI Low Carbon และเล่มสองประเภท บันทึกใน SQLite พร้อม revision และอัปเดตหลายแท็บ</p><p>สร้าง DOCX/PDF และเก็บภาพเล่มสรุปในพื้นที่ส่วนตัวของเซิร์ฟเวอร์</p><p>วันจัดค่ายและกำหนดการตามเล่ม 28 ต.ค.–3 พ.ย. 2569</p></div></section><section class="panel"><div class="panel-head"><h2>ก่อนเชิญทีม</h2></div><div class="system-list"><p>ทดสอบการเข้าสู่ระบบของเจ้าของและสมาชิกสองบทบาท รวมถึงสิทธิ์ การลงนาม และการส่งออกเล่ม</p><p>ตั้ง SMTP โฮสต์ HTTPS และสำรองฐานข้อมูล/ไฟล์ พร้อมทดสอบการกู้คืน</p><a class="inline-link" href="/research/cloud-activation.md" target="_blank" rel="noopener">ดูสถานะและขั้นตอนเปิดใช้งาน ${icon('external')}</a></div></section></div><div class="research-links"><a class="btn" href="/api/export?kind=all" download>${icon('download')}ส่งออกข้อมูลทั้งหมด</a></div>`}
function accessRequestsPanel(){
  if(Cloud.profile()?.role!=='owner')return '';
  const pending=(data.accessRequests||[]).filter(item=>item.status==='pending');
  return `<section class="panel section-gap"><div class="panel-head"><div><h2>คำขอเข้าร่วมทีม</h2><small>ตรวจว่าเป็นคนในทีมจริงก่อนอนุมัติ · อีเมลยังไม่ได้ยืนยันด้วยลิงก์</small></div><span class="pill amber">${pending.length} รอตรวจ</span></div>${pending.length?`<div class="access-request-list">${pending.map(item=>`<article class="access-request" data-request-id="${esc(item.user_id)}"><div><strong>${esc(item.display_name)}</strong><p>${esc(item.email)}</p><small>ส่งคำขอ ${date(item.requested_at)}</small></div><div class="access-request-actions"><label>บทบาท<select name="role"><option value="member">สมาชิก</option><option value="secretary">เลขานุการ</option><option value="lead">ผู้รับผิดชอบโครงการ</option><option value="viewer">ผู้สังเกตการณ์</option></select></label><button class="btn primary small" data-action="access-approve" data-id="${esc(item.user_id)}">อนุมัติ</button><button class="btn secondary small" data-action="access-reject" data-id="${esc(item.user_id)}">ไม่อนุมัติ</button></div></article>`).join('')}</div>`:'<p class="inbox-empty">ยังไม่มีคำขอรออนุมัติ</p>'}</section>`;
}
function memberOverviewPage(){
  const totals=data.memberOverview,meta=data.meta||{};
  if(!totals)return heading('ภาพรวมโครงการ','สรุปสำหรับบัญชีสมาชิก · อ่านอย่างเดียว','','PROJECT OVERVIEW')+notice('ยอดสรุปยังไม่พร้อม กรุณาโหลดหน้าใหม่หรือติดต่อเจ้าของระบบ',null);
  const total=Number(totals.taskTotal)||0,done=Number(totals.taskDone)||0;
  const period=meta.projectStart&&meta.projectEnd?`${date(meta.projectStart)}–${date(meta.projectEnd)} 2569`:'ยังไม่กำหนดวันค่าย';
  return heading('ภาพรวมโครงการ','สรุปความคืบหน้าของทีมค่ายสำหรับสมาชิก · อ่านอย่างเดียว','','PROJECT OVERVIEW')
    +`<div class="project-strip"><span>${icon('location')}${esc(meta.location||'พื้นที่ดำเนินโครงการ')}</span><span>${icon('calendar')}${esc(period)}</span><span>${icon('users')}${Number(totals.departmentCount)||0} ฝ่าย</span></div>`
    +`<div class="notice muted">${icon('lock')}<span>หน้านี้แสดงยอดสรุปเท่านั้น บัญชีสมาชิกแก้งาน งบ ฝ่าย และข้อมูลผู้สมัครไม่ได้</span></div>`
    +`<div class="cards4">${stat('ความคืบหน้างาน',`${total?Math.round(done/total*100):0}<small>%</small>`,`${done} จาก ${total} งานเสร็จแล้ว`,'chart',true)}${stat('งานที่กำลังทำ',Number(totals.taskProgress)||0,`${Number(totals.taskBlocked)||0} งานติดปัญหา`,'tasks')}${stat('ฝ่ายในโครงการ',Number(totals.departmentCount)||0,'รวมฝ่ายที่ใช้งาน','users')}${stat('งบแผนรวม',`฿${money(totals.budgetPlanned)}`,`ใช้จริงที่บันทึก ฿${money(totals.budgetActual)}`,'wallet')}</div>`;
}
function cloudSettingsPage(){
  const person=Cloud.profile();
  const healthy=Boolean(lastSyncAt)&&!lastSyncError;
  const health=person.role!=='owner'?'':`<section class="panel section-gap" aria-label="สถานะระบบสำหรับผู้ดูแล"><div class="panel-head"><div><h2>สถานะระบบสำหรับผู้ดูแล</h2><small>ค่าที่ตรวจได้จากเบราว์เซอร์นี้ ไม่ใช่ยอดใช้งานทั้งองค์กร</small></div><span class="pill ${healthy?'green':'amber'}">${healthy?'อ่านข้อมูลล่าสุดสำเร็จ':'รอตรวจการเชื่อมต่อ'}</span></div><div class="panel-body"><div class="summary-grid">${stat('ข้อมูลล่าสุด',lastSyncAt?esc(new Intl.DateTimeFormat('th-TH',{dateStyle:'short',timeStyle:'medium'}).format(lastSyncAt)):'ยังไม่สำเร็จ','เวลาที่เบราว์เซอร์นี้โหลดข้อมูลสำเร็จ','clock')}${stat('เวลาโหลดครั้งล่าสุด',lastSyncMs===null?'—':`${num(lastSyncMs)} ms`,'รวมคำขอที่ใช้สร้างหน้าปัจจุบัน','activity')}${stat('การแจ้งเตือนสด',connected?'เชื่อมต่อ':'ไม่ได้เชื่อมต่อ',connected?'รับการเปลี่ยนแปลงจากฐานข้อมูล':'อ่านและบันทึกยังอาจทำงานได้','database')}${stat('ข้อมูลในหน้านี้',num(Object.values(data||{}).filter(Array.isArray).reduce((sum,rows)=>sum+rows.length,0)),'จำนวนรายการที่บัญชีนี้อ่านได้ ไม่ใช่ขนาดฐาน','file')}</div>${lastSyncError?`<p class="form-error">โหลดข้อมูลล่าสุดไม่สำเร็จ: ${esc(lastSyncError)}</p>`:''}<p class="field-note">โควตา Egress, Log Ingestion และขนาดฐานข้อมูลต้องตรวจในหน้า Usage ของ Supabase; ตัวเลขเหล่านั้นไม่ถูกส่งให้เว็บ จึงไม่แสดงค่าประมาณแทนค่าจริง</p></div></section>`;
  return heading('ระบบออนไลน์ของทีม','ฐานข้อมูล Supabase สำหรับ R-SA Sci 46','','SYSTEM & CONNECTIONS')
    +`<div class="notice muted">${icon('lock')}<span>ผู้สมัครใหม่ต้องรอเจ้าของระบบอนุมัติก่อนเข้าถึงข้อมูลโครงการ · ใช้อีเมลและรหัสผ่านที่ตั้งเอง</span></div>`
    +`<section class="panel"><div class="panel-head"><h2>บัญชีปัจจุบัน</h2><span class="pill green">${esc(roles[person.role]||person.role)}</span></div><div class="panel-body"><p>${esc(person.email)}</p><p>วันค่าย 28 ต.ค.–3 พ.ย. 2569 · งบแผนตามรายการปัจจุบัน</p><label class="remember-setting"><input id="remember-device-setting" type="checkbox" ${Cloud.rememberDevice()?'checked':''}> จำการเข้าสู่ระบบบนอุปกรณ์นี้</label><p class="field-note">บนอุปกรณ์ส่วนตัวไม่ต้องเข้าสู่ระบบทุกครั้ง · ปิดบนเครื่องที่ใช้ร่วมกัน</p><form id="cloud-password-form" class="password-change"><label>ตั้ง/เปลี่ยนรหัสผ่านของฉัน<input type="password" name="password" minlength="10" required autocomplete="new-password" placeholder="อย่างน้อย 10 ตัวอักษร"></label><button class="btn secondary small" type="submit">บันทึกรหัสผ่าน</button></form><button class="btn" data-action="cloud-logout">${icon('logout')}ออกจากระบบ</button></div></section>`
    +health+accessRequestsPanel()
    +`<section class="panel section-gap"><div class="panel-head"><h2>การใช้งานออนไลน์</h2></div><div class="system-list"><p>เล่มโครงการส่งออก DOCX ได้ ส่วน PDF ออนไลน์ยังไม่พร้อม ให้บันทึก DOCX เป็น PDF จาก Word ชั่วคราว</p><p>ยังต้องทดสอบบัญชีสมาชิกอีกหนึ่งคนก่อนยืนยันสิทธิ์ทุกบทบาท และยังไม่มีอีเมลรีเซ็ตรหัสผ่านอัตโนมัติ</p><button type="button" class="btn secondary" data-action="cloud-backup">${icon('download')}ส่งออกข้อมูลทั้งหมดเป็น JSON</button></div></section>`;
}
function advisorInboxPage(person){
  const books=[['proposal','เล่มเสนอโครงการ',getProposalDraft(data)],['summary','เล่มสรุปโครงการ',getSummaryDraft(data)]];
  const cards=books.map(([kind,title,draft])=>{
    const slots=(data.signing?.slots||[]).filter(slot=>slot.book_kind===kind&&slot.signer_user_id===person.id);
    const sent=Boolean((data.signing?.rounds||[]).find(round=>round.book_kind===kind&&round.draft_version===draft?.version));
    const approvals=slots.map(slot=>latestApproval(data.signing?.approvals,slot,draft?.version)).filter(Boolean);
    const approved=approvals.length>0;
    const edited=approvals.some(item=>item.draft_version<draft?.version);
    const state=approved?(edited?'ลงนามแล้ว · มีการแก้เล่ม':'อนุมัติแล้ว'):!slots.length?'รอมอบหมายช่องลงนาม':sent?'รอตรวจและลงนาม':'รอเจ้าของโครงการส่งเล่ม';
    return `<section class="panel"><div class="panel-head"><div><h2>${title}</h2><small>ฉบับบันทึก รุ่น ${draft?.version||'—'}</small></div><span class="pill ${approved?'green':sent&&slots.length?'amber':'gray'}">${state}</span></div><div class="panel-body"><p class="report-copy">${slots.length?`ชื่อในช่องลงนาม: ${slots.map(slot=>esc(slot.display_name||person.name)).join(' · ')}`:'เจ้าของโครงการจะผูกบัญชีของคุณกับช่องอาจารย์ที่ปรึกษา'}</p><div class="book-export-actions"><a class="btn secondary" href="#${kind}">${icon('book')} อ่านเล่มทุกหัวข้อ</a><a class="btn ${sent&&slots.length?'primary':'secondary'}" href="#signing" data-sign-book="${kind}">${icon('check')} ${approved?'ดูประวัติการอนุมัติ':'ไปหน้าลงนาม'}</a></div></div></section>`;
  }).join('');
  return heading('พื้นที่อาจารย์ที่ปรึกษา','ตรวจเล่มออนไลน์ และอนุมัติด้วยบัญชีของคุณเมื่อโครงการส่งฉบับพร้อมลงนาม','','ADVISOR REVIEW')+
    `<div class="notice muted">${icon('lock')}<span>สิทธิ์นี้อ่านเล่มและงบประมาณได้ แต่แก้ไขข้อมูลไม่ได้ · หากเล่มเปลี่ยนหลังลงนาม ระบบจะคงลายเซ็นเดิมและระบุรุ่นที่ลงนามไว้</span></div><div class="book-export-actions"><a class="btn secondary" href="#budget">${icon('wallet')} ดูงบประมาณหลัก</a></div>`+
    `<div class="two-columns section-gap">${cards}</div>`+
    `<section class="panel section-gap"><div class="panel-head"><h2>วิธีตรวจและอนุมัติ</h2></div><div class="panel-body report-copy">1. เปิดเล่มและตรวจทุกหัวข้อหรือดาวน์โหลด Word · 2. ฝากลายเซ็นส่วนตัวในหน้าลงนาม · 3. หลังเจ้าของโครงการกดส่งเล่มแล้ว กดอนุมัติในช่องชื่อของคุณ ระบบบันทึกเวลาและประวัติไว้</div></section>`;
}
function inboxPage(){
  const person=Cloud.active()?Cloud.profile():null;
  if(!person)return heading('กล่องงานของฉัน','สิ่งที่มอบหมายให้แต่ละบัญชี')+notice('กล่องงานรายคนจะแสดงหลังเข้าสู่ระบบออนไลน์และตั้งค่าผู้รับผิดชอบ',null);
  if(person.role==='advisor')return advisorInboxPage(person);
  const match=value=>value===person.id||value===person.email;
  const tasks=data.tasks.filter(item=>!item.archived&&item.status!=='done'&&item.status!=='cancel'&&match(item.owner)).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
  const decisions=data.decisions.filter(item=>item.status!=='resolved'&&match(item.owner));
  const approvals=(data.signing?.slots||[]).filter(slot=>slot.signer_user_id===person.id).filter(slot=>{const version=(slot.book_kind==='proposal'?getProposalDraft(data):getSummaryDraft(data))?.version;const sent=(data.signing?.rounds||[]).some(round=>round.book_kind===slot.book_kind&&round.draft_version===version);return sent&&!latestApproval(data.signing?.approvals,slot,version);});
  const taskCards=tasks.map(item=>`<a class="inbox-item" href="#tasks"><span class="inbox-symbol">${icon('tasks')}</span><div><strong>${esc(item.title)}</strong><small>${esc(deptName(item.department))} · ${item.due&&item.due<todayISO()?'เลยกำหนด ':item.due?'กำหนด ':''}${date(item.due)}</small></div>${statusPill(item.status)}</a>`).join('');
  const decisionCards=decisions.map(item=>`<a class="inbox-item" href="#decisions"><span class="inbox-symbol">${icon('flag')}</span><div><strong>${esc(item.title)}</strong><small>รอข้อสรุป · ${date(item.due)}</small></div></a>`).join('');
  const signCards=approvals.map(slot=>`<a class="inbox-item" href="#signing" data-sign-book="${esc(slot.book_kind)}"><span class="inbox-symbol">${icon('check')}</span><div><strong>ตรวจและอนุมัติ${slot.book_kind==='proposal'?'เล่มเสนอโครงการ':'เล่มสรุปโครงการ'}</strong><small>${esc(slot.position_title||'ผู้ลงนาม')} · ${esc(slot.display_name||person.name)}</small></div><span class="pill amber">รอลงนาม</span></a>`).join('');
  return heading('กล่องงานของฉัน','สิ่งที่รอบัญชี '+esc(person.email),'','PERSONAL WORKSPACE')+notice('นี่คือรายการเฉพาะบัญชีในเว็บ ยังไม่ส่งข้อความออกนอกเว็บ จึงไม่ต้องมี LINE OA',null)+`<div class="inbox-grid"><section class="panel"><div class="panel-head"><h2>งานที่รับผิดชอบ</h2><span class="pill blue">${tasks.length}</span></div>${taskCards||'<p class="inbox-empty">ยังไม่มีงานที่มอบหมายให้คุณ</p>'}</section><section class="panel"><div class="panel-head"><h2>รอการตัดสินใจ</h2><span class="pill amber">${decisions.length}</span></div>${decisionCards||'<p class="inbox-empty">ไม่มีประเด็นรอคุณตัดสินใจ</p>'}</section><section class="panel"><div class="panel-head"><h2>เล่มที่รอลงนาม</h2><span class="pill green">${approvals.length}</span></div>${signCards||'<p class="inbox-empty">ไม่มีเล่มที่รอคุณลงนาม</p>'}</section></div>`;
}
const renderers={overview,inbox:inboxPage,tasks:tasksPage,departments:departmentsPage,budget:budgetPage,materials:materialsPage,timeline:timelinePage,metrics:()=>renderEvaluation(data,evaluationView,{icon,esc,money,num,heading,stat,field,select,departmentField,options,addButton}),proposal:proposalPage,signing:()=>renderSigning(data,signingBook,Cloud.active()?Cloud.profile():null)+renderSigningGuide(data,Cloud.active()?Cloud.profile():null),summary:summaryPage,notes:notesPage,decisions:decisionsPage,documents:documentsPage,settings:()=>Cloud.active()?cloudSettingsPage():settingsPage()};
renderers.overview=()=>isSharedMember()?memberOverviewPage():overview();
renderers.profile=()=>{const person=personInfo(),memberRow=data.members.find(item=>item.id===person.id);return renderProfile(person,deptName(memberRow?.department),Cloud.rememberDevice());};
renderers.planning=()=>{const period=proposalPayload(getProposalDraft(data))._rsa;return renderPlanning(data,{department:planDepartment,view:planView,stage:planStage,mapMode:planMapMode,mapFilter:planMapFilter,mapQuery:planMapQuery,showAllCanvas:planMapAllCanvas,campStart:period.campStart||'2026-10-28',campEnd:period.campEnd||'2026-11-03',canEdit:!Cloud.active()||['owner','lead'].includes(Cloud.profile()?.role)||Cloud.profile()?.role==='secretary'&&secretaryCan('tasks'),heading,icon,deptName,ownerName,date,statusPill});};
renderers.inbox=()=>inboxPage()+renderAlerts(personalAlerts(data,Cloud.active()?Cloud.profile():null,todayISO()),readAlerts());
function render(){if(!data)return;route=location.hash.slice(1)||'overview';if(!renderers[route])route='overview';if(isAdvisor()&&!advisorRoutes.has(route))route='inbox';$('#app').innerHTML=shell(renderers[route]());if(Cloud.active()){const person=Cloud.profile();$('.profile strong').textContent=person.name;$('.profile small').textContent=roles[person.role]||person.role;$('.profile .avatar').textContent=person.name.slice(0,1).toUpperCase();$('.top-actions .avatar').textContent=person.name.slice(0,1).toUpperCase();$('.bottom-note a').textContent='Supabase · ข้อมูลออนไลน์';const label=$('.live-label');label.innerHTML=`<span class="live-dot"></span>${connected?'อัปเดตเรียลไทม์':'เชื่อมต่อฐานข้อมูล'}`;}if(isAdvisor()){document.querySelector('.brand')?.setAttribute('href','#inbox');document.querySelector('#global-search')?.remove();document.querySelector('.sidebar-note')?.remove();for(const item of document.querySelectorAll('.proposal-studio input,.proposal-studio textarea,.proposal-studio select,.proposal-studio button:not([data-action="proposal-step"]):not([data-action="summary-step"])'))item.disabled=true;for(const item of document.querySelectorAll('.proposal-studio .book-top-actions,.proposal-studio .book-footer button[type="submit"],.proposal-studio [data-action="proposal-add-row"],.proposal-studio [data-action="proposal-remove-row"],.proposal-studio [data-action="proposal-pull"],.proposal-studio [data-action="summary-add"],.proposal-studio [data-action="summary-remove"],.proposal-studio [data-action="summary-pull"]'))item.remove();}if(route==='proposal'||route==='summary')signingBook=route;signaturePad=setupSignaturePad();if(route==='budget')bindExpenseBrowser(document.querySelector('.payment-browser'),data,expenseFilters);document.title=`${navItems.find(n=>n[0]===route)?.[2]||'ภาพรวม'} · R-SA 46`}
const renderBase=render;
render=function(){renderBase();if(!data)return;const person=personInfo();const profile=$('.profile');if(profile){profile.outerHTML=`<a class="profile profile-link" href="#profile" aria-label="ตั้งค่าโปรไฟล์"><span class="avatar">${esc(person.name.slice(0,1).toUpperCase())}</span><span><strong>${esc(person.name)}</strong><small>${esc(person.roleLabel)}</small></span>${icon('chevron')}</a>`;}const avatar=$('.top-actions .avatar');if(avatar)avatar.outerHTML=`<a class="avatar top-profile-link" href="#profile" aria-label="ตั้งค่าโปรไฟล์">${esc(person.name.slice(0,1).toUpperCase())}</a>`;if(Cloud.active()){const unread=personalAlerts(data,Cloud.profile(),todayISO()).filter(item=>!readAlerts().has(item.id)).length;const bell=$('[data-action="notifications"]');if(bell){bell.setAttribute('aria-label',`แจ้งเตือน ${unread} รายการ`);if(unread)bell.insertAdjacentHTML('beforeend',`<span class="notification-badge">${Math.min(unread,99)}</span>`);}}};
const renderWithAccount=render;
render=function(){renderWithAccount();if(!data)return;document.querySelectorAll('.team-card .pill,.project-strip .pill').forEach(el=>{if(/รอยืนยัน|ยืนยันทีมแล้ว|ยืนยันแล้ว/.test(el.textContent))el.remove();});document.querySelectorAll('.department-content small').forEach(el=>{if(/รอยืนยันทีม|ยืนยันทีมแล้ว/.test(el.textContent))el.remove();});document.querySelectorAll('.form-check').forEach(el=>{if(el.querySelector('#f-confirmed'))el.remove();});document.querySelectorAll('.field-note').forEach(el=>{if(el.textContent.includes('ต้องยืนยันกับทีมก่อนใช้เป็นเจ้าของงานจริง'))el.textContent=el.textContent.replace(' · ต้องยืนยันกับทีมก่อนใช้เป็นเจ้าของงานจริง','');});};
const renderWithoutOldConfirmation=render;
render=function(){renderWithoutOldConfirmation();if(route==='materials')document.querySelectorAll('.table-row td:first-child .tag-note').forEach(el=>{if(el.textContent.trim()==='รอยืนยัน')el.textContent='ยังไม่ระบุ';});};
const renderWithAdvisorReview=render;
render=function(){
  renderWithAdvisorReview();
  if(!data)return;
  if(Cloud.profile()?.role==='owner')for(const select of document.querySelectorAll('.access-request select[name="role"]')){
    const option=document.createElement('option');option.value='advisor';option.textContent='อาจารย์ที่ปรึกษา';select.append(option);
  }
  if(!['proposal','summary','signing'].includes(route))return;
  const book=route==='signing'?signingBook:route;
  const draft=book==='proposal'?getProposalDraft(data):getSummaryDraft(data);
  const sent=(data.signing?.rounds||[]).some(round=>round.book_kind===book&&round.draft_version===draft?.version);
  const assigned=(data.signing?.slots||[]).filter(slot=>slot.book_kind===book&&slot.signer_user_id).length;
  const priorApprovals=(data.signing?.slots||[]).filter(slot=>slot.book_kind===book&&latestApproval(data.signing?.approvals,slot,draft?.version)?.draft_version<draft?.version).length;
  for(const page of document.querySelectorAll('.signing-page')){
    const panel=document.createElement('section');panel.className='panel signing-dispatch';
    const owner=Cloud.profile()?.role==='owner';
    const advisor=Cloud.profile()?.role==='advisor';
    const mine=(data.signing?.slots||[]).some(slot=>slot.book_kind===book&&slot.signer_user_id===Cloud.profile()?.id);
    const message=advisor&&!mine?'บัญชีนี้ยังไม่ถูกผูกกับช่องลงนามอาจารย์ กรุณาให้เจ้าของโครงการเลือกบัญชีในหน้าลงนาม':sent?`ส่งเล่มรุ่น ${draft.version} ให้ผู้ลงนามแล้ว · ${assigned} บัญชีที่ผูกช่องลงนาม`:priorApprovals?`เล่มรุ่น ${draft?.version||'—'} แก้ไขหลังลงนาม · คงลายเซ็นเดิม ${priorApprovals} ช่อง`:`เล่มรุ่น ${draft?.version||'—'} ยังไม่ถูกส่งให้ลงนาม`;
    panel.innerHTML=`<div class="panel-head"><div><h2>ขั้นส่งเล่มให้ตรวจและลงนาม</h2><small>${esc(message)}</small></div><span class="pill ${sent?'green':'amber'}">${sent?'ส่งแล้ว':priorApprovals?'แก้ไขหลังลงนาม':'ยังไม่ส่ง'}</span></div><div class="panel-body"><p class="field-note">ลายเซ็นเดิมยังอยู่หลังแก้เล่ม พร้อมบันทึกประวัติการแก้ · หากมีผู้ลงนามใหม่จึงส่งเล่มรุ่นล่าสุดให้ตรวจ</p>${owner&&!sent?`<button type="button" class="btn primary" data-action="book-send-signing" data-book="${book}" ${!draft?.version||!assigned?'disabled':''}>${icon('check')} เล่มเรียบร้อย · ส่งให้ผู้ลงนาม</button>`:''}${owner&&!assigned?'<p class="field-note">กรุณาผูกบัญชีผู้ลงนามในช่องด้านล่างอย่างน้อยหนึ่งคนก่อนส่ง</p>':''}</div>`;
    const introduction=page.querySelector(':scope > .page-heading, :scope > .embedded-signing-heading');
    if(introduction)introduction.after(panel);else page.prepend(panel);
    if(!sent)for(const button of page.querySelectorAll('[data-action="sign-approve"]')){button.disabled=true;button.title='รอเจ้าของโครงการกดส่งเล่มฉบับนี้';}
  }
  if(isAdvisor())for(const link of document.querySelectorAll('.signing-page .heading-actions a'))link.textContent='กลับไปตรวจเล่ม';
};
const renderWithPlanning=render;
render=function(){renderWithPlanning();if(!data)return;document.querySelectorAll('.proposal-studio textarea').forEach(growBookTextarea);const strip=document.querySelector('.project-strip>span:nth-child(2)');if(strip&&!isSharedMember()){const period=proposalPayload(getProposalDraft(data))._rsa;const format=iso=>new Intl.DateTimeFormat('th-TH',{day:'numeric',month:'short',year:'numeric'}).format(new Date(`${iso}T12:00:00`));strip.innerHTML=`${icon('calendar')}${esc(format(period.campStart||'2026-10-28'))}–${esc(format(period.campEnd||'2026-11-03'))}`;}if(route==='timeline'&&weatherState.status==='idle')refreshWeather();};
const renderWithRoleGate=render;
render=function(){
  if(isSharedMember()&&!['overview','profile','settings'].includes(location.hash.slice(1))){
    history.replaceState(null,'',location.pathname+location.search+'#overview');
  }
  renderWithRoleGate();
};
const renderBeforeMindmap=render;
let mindmapController;
const canEditMindmapTasks=()=>!Cloud.active()||['owner','lead'].includes(Cloud.profile()?.role)||Cloud.profile()?.role==='secretary'&&secretaryCan('tasks');
render=function(){
  renderBeforeMindmap();
  if(Cloud.active()&&['proposal','summary','signing'].includes(route)&&data?.signing?.available&&data.signing.imagesLoaded===false)refresh().catch(()=>toast('โหลดลายเซ็นไม่สำเร็จ กรุณาลองใหม่'));
  mindmapController=route==='planning'&&planView==='map'?mountMindmap({onLink:linkMindmapTasks,onUnlink:unlinkMindmapTasks,onArrange:()=>{render();mindmapController?.focusStart();}}):null;
  if(route==='tasks'&&pendingTaskDrilldown){pendingTaskDrilldown=false;requestAnimationFrame(()=>document.querySelector('.task-focus-chip,.task-buckets')?.scrollIntoView({block:'start'}));}
};
const renderWithStableSidebar=render;
render=function(){const previousRoute=route,sidebarTop=$('.sidebar')?.scrollTop||0,navTop=$('.sidebar .nav')?.scrollTop||0;renderWithStableSidebar();if(previousRoute===route){if($('.sidebar'))$('.sidebar').scrollTop=sidebarTop;if($('.sidebar .nav'))$('.sidebar .nav').scrollTop=navTop;}updateLiveStatus();};
async function linkMindmapTasks(sourceId,targetId){
  if(!canEditMindmapTasks()){toast('บัญชีนี้ดูผังได้ แต่แก้ความเชื่อมโยงไม่ได้');return;}
  const target=data.tasks.find(task=>task.id===targetId);
  if(!target){toast('ไม่พบงานปลายทาง');return;}
  if(sourceId===targetId){toast('งานอ้างอิงตัวเองไม่ได้');return;}
  if(sourceId&&!data.tasks.some(task=>task.id===sourceId)){toast('ไม่พบงานต้นทาง');return;}
  if(wouldCreateDependencyCycle(data.tasks,sourceId,targetId)){toast('เชื่อมแบบนี้จะทำให้งานวนกลับไปหาตัวเอง');return;}
  if(taskDependencies(target).includes(sourceId))return;
  const extra=extraTaskDependencies(target);
  const patch=target.dependency?{extraDependenciesJson:JSON.stringify([...extra,sourceId])}:{dependency:sourceId};
  try{
    await api(`/api/records/tasks/${encodeURIComponent(targetId)}`,{method:'PATCH',body:JSON.stringify({version:target.version,...patch})});
    await refresh();
    toast('เชื่อมงานที่ต้องเสร็จก่อนแล้ว');
  }catch(error){toast(error.status===409?'มีคนแก้งานนี้แล้ว กรุณาโหลดหน้าใหม่ก่อนเชื่อมอีกครั้ง':error.message);}
}
async function unlinkMindmapTasks(sourceId,targetId){
  if(!canEditMindmapTasks()){toast('บัญชีนี้ดูผังได้ แต่แก้ความเชื่อมโยงไม่ได้');return;}
  const target=data.tasks.find(task=>task.id===targetId);
  if(!target||!taskDependencies(target).includes(sourceId))return;
  const extra=extraTaskDependencies(target);
  const patch=target.dependency===sourceId?{dependency:extra[0]||'',extraDependenciesJson:JSON.stringify(extra.slice(1))}:{extraDependenciesJson:JSON.stringify(extra.filter(id=>id!==sourceId))};
  try{await api(`/api/records/tasks/${encodeURIComponent(targetId)}`,{method:'PATCH',body:JSON.stringify({version:target.version,...patch})});await refresh();toast('ลบเส้นเชื่อมแล้ว');}
  catch(error){toast(error.status===409?'มีคนแก้งานนี้แล้ว กรุณาโหลดหน้าใหม่ก่อนลบเส้น':error.message);}
}
function growBookTextarea(element){if(!element)return;element.style.height='auto';element.style.height=Math.min(element.scrollHeight+4,900)+'px';}
async function refreshWeather(){weatherState={status:'loading'};if(route==='timeline')render();try{weatherState={status:'ready',...await loadWeather()};}catch(error){weatherState={status:'error',error:error.message};}if(route==='timeline')render();}
function field(name,label,value='',type='text',full=false,extra=''){return `<div class="form-field ${full?'full':''}"><label for="f-${name}">${label}</label>${type==='textarea'?`<textarea id="f-${name}" name="${name}" ${extra}>${esc(value)}</textarea>`:`<input id="f-${name}" name="${name}" type="${type}" value="${esc(value)}" ${extra}>`}</div>`}
function select(name,label,values,value='',emptyLabel,full=false){return `<div class="form-field ${full?'full':''}"><label for="f-${name}">${label}</label><select id="f-${name}" name="${name}">${options(values,value,emptyLabel)}</select></div>`}
function departmentField(value){return select('department','ฝ่ายรับผิดชอบ',activeDepartments().map(d=>[d.id,d.name]),value,'ยังไม่ระบุฝ่าย')}
function phaseOptions(){return [...new Set(['ก่อนค่าย','ระหว่างค่าย','หลังค่าย',...data.tasks.map(task=>task.phase).filter(Boolean)])]}
function phaseField(value){return `<div class="form-field"><label for="f-phase">ช่วงงาน / ขั้นตอนงาน</label><input id="f-phase" name="phase" list="task-phase-options" value="${esc(value||'')}" maxlength="100" placeholder="เลือกหรือพิมพ์ช่วงงานใหม่"><datalist id="task-phase-options">${phaseOptions().map(phase=>`<option value="${esc(phase)}"></option>`).join('')}</datalist></div>`}
function budgetCategoryField(value){const categories=[...new Set([SHARED_BUDGET_CATEGORY,...data.budget.map(row=>budgetCategory(row.category)).filter(Boolean)])];return `<div class="form-field"><label for="f-category">หมวดงบที่ใช้เบิก</label><div class="budget-category-entry"><input id="f-category" name="category" list="budget-category-options" value="${esc(budgetCategory(value))}" maxlength="200" placeholder="เลือกหรือพิมพ์ชื่อหมวดใหม่" required><button type="button" class="btn secondary" data-action="budget-new-category">+ หมวดใหม่</button></div><datalist id="budget-category-options">${categories.map(category=>`<option value="${esc(category)}"></option>`).join('')}</datalist><small class="field-note">พิมพ์ชื่อหมวดใหม่ แล้วบันทึกรายการงบนี้เพื่อสร้างหมวด</small></div>`}
function ownerField(value){return select('owner','ผู้รับผิดชอบ',data.members.map(m=>[m.id,m.name]),value,'ยังไม่มอบหมาย')}
function checkbox(name,label,value){return `<div class="form-check"><input id="f-${name}" type="checkbox" name="${name}" ${value?'checked':''}><label for="f-${name}">${label}</label></div>`}
function formContent(kind,r){const evaluation=evaluationForm(kind,r,{icon,esc,money,num,heading,stat,field,select,departmentField,options,addButton});if(evaluation!==null)return evaluation;switch(kind){case 'tasks':return `<div class="form-grid">${field('title','ชื่องาน / สิ่งที่ต้องส่งมอบ',r.title,'text',true,'required maxlength="250"')}${departmentField(r.department)}${ownerField(r.owner)}${select('status','สถานะ',Object.entries(statuses).map(([k,v])=>[k,v[0]]),r.status||'todo')}${select('priority','ความสำคัญ',[['high','สำคัญมาก'],['medium','ปกติ'],['low','ต่ำ']],r.priority||'medium')}${field('due','กำหนดส่ง',r.due,'date')}${phaseField(r.id?r.phase:'ก่อนค่าย')}${field('description','รายละเอียด / เงื่อนไขการส่งมอบ',r.description,'textarea',true)}${field('evidenceUrl','ลิงก์หลักฐาน / ผลงาน (จำเป็นเมื่อตั้งเสร็จ)',r.evidenceUrl,'url',true,'placeholder="https://…"')}${select('dependency','งานที่ต้องเสร็จก่อน',data.tasks.filter(t=>t.id!==r.id&&(!t.archived||t.id===r.dependency)).map(t=>[t.id,t.title+(t.archived?' (ประวัติ)':'' )]),r.dependency,'ไม่มีงานก่อนหน้า',true)}${checkbox('blocked','งานนี้ติดปัญหา',r.blocked)}${checkbox('confirmed','ยืนยันรายละเอียดงานแล้ว',r.confirmed)}${field('blocker','สาเหตุที่ติดปัญหา / สิ่งที่รอ',r.blocker,'text',true)}</div><div class="form-section">${checkbox('archived','เก็บงานนี้ในประวัติ',r.archived)}${r.sourceOwner?`<p class="field-note">ผู้รับมอบหมายในข้อมูลตั้งต้น: ${esc(r.sourceOwner)} · ต้องยืนยันกับทีมก่อนใช้เป็นเจ้าของงานจริง</p>`:''}</div>`;
case 'departments':return `<div class="form-grid">${field('name','ชื่อฝ่าย',r.name,'text',true,'required maxlength="200"')}${field('scope','เป้าหมายและขอบเขต',r.scope,'textarea',true)}${field('lead','ผู้ประสานงานฝ่าย',r.lead,'text',true)}${checkbox('confirmed','ยืนยันโครงสร้างฝ่ายแล้ว',r.confirmed)}${r.id?checkbox('archived','พักใช้งานฝ่ายนี้ (คืนค่าได้)',r.archived):''}</div><p class="field-note">ถ้ายังมีงาน งบ วัสดุ หรือสมาชิกผูกอยู่ ต้องย้ายไปฝ่ายอื่นก่อนพักใช้งาน · ชื่อฝ่ายเพิ่มและแก้ได้ภายหลัง</p>`;
case 'members':return Cloud.active()
  ? `<div class="notice muted">${icon('info')}<span>บทบาทกับฝ่ายเลือกแยกกัน · อีเมลผูกกับบัญชี จึงแก้จากหน้านี้ไม่ได้</span></div><div class="form-grid">${field('name','ชื่อที่ใช้ในทีม',r.name,'text',true,'required minlength="2" maxlength="100"')}${field('email','อีเมลบัญชี',r.email,'email',true,'disabled')}${departmentField(r.department)}${r.role==='owner'?field('role-label','บทบาทเจ้าของระบบ',roles.owner,'text',false,'disabled'):select('role','บทบาทและสิทธิ์',Object.entries(roles).filter(([role])=>role!=='owner'),r.role||'member')}</div>${r.role==='owner'?'':`<div class="form-section"><h3>งานที่มอบหมายให้เลขานุการ</h3><p class="field-note">เลือกเป็นรายบัญชี มีผลเฉพาะเมื่อบทบาทเป็นเลขานุการ · ไม่เปิดสิทธิ์ใดให้อัตโนมัติ</p><div class="secretary-scope-grid">${checkbox('secretary_evaluation','บันทึก SROI และ Low Carbon',r.permissions?.evaluation)}${checkbox('secretary_aar','จดบันทึก AAR',r.permissions?.aar)}${checkbox('secretary_receipts','ตรวจบิลและขอข้อมูลเพิ่ม',r.permissions?.receipts)}${checkbox('secretary_tasks','ช่วยอัปเดตงานและความเห็น',r.permissions?.tasks)}</div></div>`}`
  : `<div class="notice muted">${icon('info')}<span>บันทึกสมาชิกเพื่อวางแผนและมอบหมายงาน ยังไม่สร้างบัญชีหรือส่งคำเชิญ</span></div><div class="form-grid">${field('name','ชื่อที่ใช้ในทีม',r.name,'text',true,'required maxlength="100"')}${field('email','อีเมล',r.email,'email',true)}${departmentField(r.department)}${select('role','บทบาทที่วางแผน',Object.entries(roles),r.role||'member')}</div>`;
case 'budget':return `<div class="form-grid">${field('title','บรรทัดแจกแจง / รายการงบ',r.title,'text',true,'required')}${budgetCategoryField(r.category)}${field('subgroup','หัวข้อย่อยในหมวด (ถ้ามี)',r.subgroup||'','text',true)}${field('quantity','จำนวน (ไม่บังคับ)',r.quantity,'number',false,'min="0" step="any"')}${field('unit','หน่วย (ไม่บังคับ)',r.unit)}${field('unitPrice','ราคาต่อหน่วย (ไม่บังคับ)',r.unitPrice,'number',false,'min="0" step="0.01"')}${field('planned','จำนวนเงินรายการนี้ (บาท)',r.planned,'number',false,`min="0" step="0.01" data-auto-total="${isAutomaticBudgetTotal(r.planned,r.quantity,r.unitPrice)}"`)}${field('actual','ใช้จริง (บาท)',r.actual,'number',false,'min="0" step="0.01"')}${field('actualDate','วันที่ใช้จ่าย',r.actualDate,'date')}${select('status','สถานะที่บันทึก',['วางแผน','รอตรวจสอบ','รออนุมัติ','อนุมัติแล้ว','จัดซื้อแล้ว','สั่งซื้อ/เบิกแล้ว','จ่ายแล้ว','ยกเลิก'],r.status||'วางแผน')}${field('evidenceUrl','ลิงก์ใบเสร็จ / หลักฐาน',r.evidenceUrl,'url',true)}${field('notes','หมายเหตุการเงิน',r.notes,'textarea',true)}</div><p class="field-note">ถ้าเป็นยอดเหมารวม ให้กรอกเฉพาะชื่อรายการกับจำนวนเงิน ไม่ต้องกรอกจำนวน หน่วย หรือราคาต่อหน่วย · หากกรอกจำนวนและราคา ระบบช่วยคำนวณให้ · หัวข้อย่อยเดียวกันจะรวมยอดอัตโนมัติ</p>`;
case 'materials':return `<div class="form-grid">${field('title','ชื่อวัสดุ / อุปกรณ์',r.title,'text',true,'required')}${departmentField(r.department)}${select('method','วิธีได้มา',['รอยืนยัน','ซื้อ','ยืม','สนับสนุน','มีอยู่แล้ว'],r.method||'รอยืนยัน')}${field('required','จำนวนที่ต้องการ',r.required,'number',false,'min="0" step="any"')}${field('unit','หน่วย',r.unit)}${field('received','รับแล้ว',r.received,'number',false,'min="0" step="any"')}${field('used','ใช้หมด / ส่งมอบออก',r.used,'number',false,'min="0" step="any"')}${field('returned','คืนแล้ว',r.returned,'number',false,'min="0" step="any"')}${select('status','สถานะ',['รอตรวจจำนวน','รอรับ','พร้อมใช้','ต้องคืน','คืนแล้ว'],r.status||'รอตรวจจำนวน')}${field('location','จุดเก็บ',r.location,'text',true)}${field('notes','หมายเหตุ',r.notes,'textarea',true)}</div><p class="field-note">เว้นว่างหากยังไม่ทราบจำนวน ใส่ 0 เฉพาะเมื่อยืนยันว่าเป็นศูนย์</p>`;
case 'metrics':return `<div class="form-grid">${field('title','ชื่อตัวชี้วัด',r.title,'text',true,'required')}${select('category','ประเภท',['KPI','SROI','Low Carbon'],r.category||'KPI')}${departmentField(r.department)}${field('baseline','Baseline',r.baseline,'number',false,'step="any"')}${field('target','เป้าหมาย',r.target,'number',false,'step="any"')}${field('actual','ผลจริง',r.actual,'number',false,'step="any"')}${field('unit','หน่วย',r.unit)}${select('status','สถานะ',['เตรียมเครื่องมือ','พร้อมเก็บ','กำลังเก็บ','ครบแล้ว','ต้องติดตาม'],r.status||'เตรียมเครื่องมือ')}${field('evidenceUrl','ลิงก์หลักฐาน',r.evidenceUrl,'url')}${field('method','วิธีเก็บและตรวจสอบข้อมูล',r.method,'textarea',true)}</div><p class="field-note">Baseline เป้าหมาย และผลจริงที่ยังไม่มีข้อมูลให้เว้นว่าง</p>`;
case 'notes':{const note={...(r.id?{}:aarSeed||{}),...r};aarSeed=null;const activities=scheduleEvents(data).filter(event=>event.date===note.date).map(event=>[event.title,`${event.time} · ${event.title}`]);if(note.scheduleActivity&&!activities.some(([value])=>value===note.scheduleActivity))activities.unshift([note.scheduleActivity,note.scheduleActivity]);return `<div class="form-grid">${field('title','หัวข้อ AAR',note.title,'text',true,'required placeholder="เช่น Daily AAR ฝ่ายวิชาการ"')}${select('type','รูปแบบ',[['daily','Daily AAR · รายวัน'],['final','Final AAR · หลังค่าย']],note.type||'daily')}${select('mood','ภาพรวมการทำงาน',[['good','เป็นไปได้ดี'],['mixed','มีสิ่งที่ต้องปรับ'],['blocked','ต้องการความช่วยเหลือ']],note.mood||'mixed')}${field('date','วันที่บันทึก',note.date||todayISO(),'date')}${departmentField(note.department)}${select('scheduleActivity','กิจกรรมในกำหนดการที่เกี่ยวข้อง',activities,note.scheduleActivity||'','ไม่ระบุกิจกรรม',true)}${field('expected','1. คาดหวังอะไร',note.expected,'textarea',true)}${field('actual','2. เกิดอะไรขึ้นจริง',note.actual,'textarea',true)}${field('reason','3. เพราะอะไร',note.reason,'textarea',true)}${field('nextStep','4. จะทำอะไรต่อ',note.nextStep,'textarea',true)}${field('owner','เจ้าของการปรับปรุง',note.owner)}${field('due','กำหนดติดตาม',note.due,'date')}</div>`;}
case 'decisions':return `<div class="form-grid">${field('title','ประเด็นที่ต้องตัดสินใจ',r.title,'text',true,'required')}${field('description','ข้อเท็จจริง / ข้อมูลที่ขัดแย้ง',r.description,'textarea',true)}${field('owner','ผู้รับผิดชอบการตัดสินใจ',r.owner)}${field('due','กำหนดข้อสรุป',r.due,'date')}${select('status','สถานะ',[['open','รอตัดสินใจ'],['resolved','บันทึกข้อสรุปแล้ว']],r.status||'open')}${field('resolution','ข้อสรุปและเหตุผล',r.resolution,'textarea',true)}</div>`;
default:return ''}}
function openEditor(kind,id){const r=id?data[kind]?.find(x=>x.id===id):{};if(!r){toast('ไม่พบรายการนี้');return}modalContext={kind,id,version:r.version};const labels={tasks:'รายละเอียดงาน',departments:'รายละเอียดฝ่าย',members:'สมาชิกในแผน',budget:'รายการงบประมาณ',materials:'วัสดุและอุปกรณ์',metrics:'ตัวชี้วัด',notes:'บันทึก AAR',decisions:'ประเด็นรอตัดสินใจ',outcomes:'ผลลัพธ์ทางสังคม · SROI',carbon:'กิจกรรมและการปล่อยคาร์บอน',assessmentSettings:'ขอบเขตและฐานเงินลงทุน'};const dialog=$('#editor');dialog.className='dialog';dialog.innerHTML=`<form id="record-form"><div class="dialog-head"><div><div class="eyebrow">${id?'UPDATE':'NEW RECORD'}</div><h2 id="dialog-title">${labels[kind]}</h2><p>${id?'แก้ไขแล้วบันทึก ทุกแท็บที่เชื่อมต่อจะได้รับข้อมูลล่าสุด' :Cloud.active()?'ข้อมูลจะบันทึกออนไลน์และอัปเดตให้ทีมแบบเรียลไทม์':'ข้อมูลจะบันทึกในเครื่องนี้'}</p></div><button type="button" class="icon-button" data-action="close-dialog" aria-label="ปิด">${icon('close')}</button></div><div class="dialog-body"><div id="form-error" class="form-error" role="alert"></div>${formContent(kind,r)}</div><div class="dialog-footer">${r.sourceUrl&&!/notion\.(so|com)/i.test(r.sourceUrl)?`<a class="inline-link" href="${safeURL(r.sourceUrl)}" target="_blank" rel="noopener">เอกสารอ้างอิง ${icon('external')}</a>`:`<span class="tag-note">${Cloud.active()?'บันทึกออนไลน์':'บันทึกในเครื่อง'}</span>`}<div class="dialog-actions"><button type="button" class="btn" data-action="close-dialog">ยกเลิก</button><button type="submit" class="btn primary" id="save-record">${icon('check')}บันทึก</button></div></div></form>${kind==='tasks'&&id?`<div class="dialog-body"><div class="form-section" style="margin:0;padding:0;border:0"><h3>บันทึกการทำงานร่วมกัน</h3><div id="comments-list">${commentsMarkup(id)}</div><form class="comment-form" id="comment-form"><input name="text" required maxlength="3000" placeholder="แจ้งความคืบหน้า หรือสิ่งที่อยากให้ทีมทราบ" aria-label="ข้อความบันทึกงาน"><button class="btn compact" type="submit">บันทึก</button></form></div><div class="form-section"><h3>ประวัติการเปลี่ยนแปลง</h3><div id="task-history">${data.activity.filter(a=>a.recordId===id).slice(-6).reverse().map(activityMarkup).join('')||'<p class="text-muted">ยังไม่มีการแก้ไขในรุ่นทดลองนี้</p>'}</div></div></div>`:''}`;bindSroiEditor(dialog.querySelector('#record-form'),kind,data);if(!dialog.open)dialog.showModal();}
const openEditorBase=openEditor;
openEditor=function(kind,id){if(kind==='members'&&Cloud.active()&&Cloud.profile()?.role!=='owner'){toast('เฉพาะเจ้าของระบบแก้ไขชื่อ ฝ่าย และบทบาทสมาชิกได้');return;}openEditorBase(kind,id);if(kind==='budget'){
  if(!id){const input=$('#f-category');if(input)input.value=budgetCategoryFilter&&budgetCategoryFilter!==BUDGET_UNCATEGORIZED?budgetCategoryFilter:SHARED_BUDGET_CATEGORY;}
  const row=id?data.budget.find(item=>item.id===id):null;
  syncBudgetTotalInput($('#f-planned'),$('#f-quantity'),$('#f-unitPrice'));
  if(row?.transactions?.length){for(const name of ['actual','actualDate']){const input=$(`#f-${name}`);if(input){input.disabled=true;input.closest('.form-field')?.insertAdjacentHTML('beforeend','<small class="field-note">คำนวณจากประวัติรายการจ่าย</small>');}}}
}if(kind==='materials'){const option=$('#f-method option[value="รอยืนยัน"]');if(option)option.textContent='ยังไม่ระบุ';}};
const openEditorWithPlanning=openEditor;
openEditor=function(kind,id){const related=kind==='notes'?(id?data.notes.find(row=>row.id===id)?.relatedTaskId:aarSeed?.relatedTaskId):null;openEditorWithPlanning(kind,id);const form=$('#record-form');if(!form)return;if(kind==='tasks'){const task=id?data.tasks.find(row=>row.id===id):{};form.querySelector('.dialog-body')?.insertAdjacentHTML('beforeend',`<div class="form-section"><h3>ช่วงเวลาของงาน</h3><div class="form-grid">${field('start','เริ่มวันที่',task.start||'','date')}${field('end','เสร็จวันที่',task.end||'','date')}${field('startTime','เริ่มเวลา',task.startTime||'','time')}${field('endTime','สิ้นสุดเวลา',task.endTime||'','time')}${checkbox('weatherSensitive','งานกลางแจ้ง / ได้รับผลกระทบจากสภาพอากาศ')}</div></div>`);const weather=form.querySelector('#f-weatherSensitive');if(weather)weather.checked=Boolean(task.weatherSensitive);}if(kind==='notes'){const note=id?data.notes.find(row=>row.id===id):{};const value=related||note?.relatedTaskId||'';form.querySelector('.dialog-body')?.insertAdjacentHTML('beforeend',`<div class="form-section"><h3>เชื่อมบทเรียนกับแผนงาน</h3>${select('relatedTaskId','งานหรือรอบฐานที่เกี่ยวข้อง',data.tasks.filter(task=>!task.archived||task.id===value).map(task=>[task.id,task.title]),value,'ไม่ระบุ',true)}</div>`);}};
const openEditorBeforeRoleGate=openEditor;
openEditor=function(kind,id){
  if(kind==='sponsors'){toast('ส่วนผู้สนับสนุนถูกถอดออกจากระบบแล้ว');return;}
  if(isSharedMember()){
    toast('บัญชีสมาชิกดูภาพรวมได้อย่างเดียว');return;
  }
  if(Cloud.profile()?.role==='secretary'){
    const scope=kind==='notes'?'aar':['metrics','outcomes','carbon','assessmentSettings'].includes(kind)?'evaluation':kind==='tasks'?'tasks':'';
    if(!scope||!secretaryCan(scope)){toast('งานนี้ไม่ได้มอบหมายสิทธิ์ให้เลขานุการบัญชีนี้');return;}
  }
  openEditorBeforeRoleGate(kind,id);
};
const openEditorBeforeRoadmap=openEditor;
openEditor=function(kind,id){
  openEditorBeforeRoadmap(kind,id);
  if(kind!=='tasks'||modalContext?.kind!=='tasks'||modalContext.id!==id)return;
  const form=$('#record-form');
  if(form&&!form.elements.roadmapKey){
    const input=document.createElement('input');input.type='hidden';input.name='roadmapKey';
    input.value=id?data.tasks.find(task=>task.id===id)?.roadmapKey||'':'';
    form.append(input);
  }
  const task=id?data.tasks.find(item=>item.id===id):null;
  const extra=extraTaskDependencies(task);
  if(extra.length){
    const select=form?.querySelector('[name="dependency"]');
    const names=extra.map(key=>data.tasks.find(item=>item.id===key)?.title||'งานที่ไม่พบ');
    select?.closest('label')?.insertAdjacentHTML('afterend',`<p class="field-note">งานก่อนหน้าเพิ่มเติม: ${names.map(esc).join(' · ')}<br>เชื่อม/ลบเส้นเพิ่มได้ที่ แผนงานของฝ่าย → ผังความคิด</p>`);
  }
  if(id&&task&&canManageTasks()){
    form.querySelector('.dialog-actions')?.insertAdjacentHTML('afterbegin',`<button type="button" class="btn task-archive-action ${task.archived?'':'danger'}" data-action="task-archive" data-id="${esc(id)}">${task.archived?'กู้คืนงาน':'ลบงาน'}</button>`);
    form.querySelector('.dialog-footer>.tag-note')?.insertAdjacentHTML('beforeend',' · ลบงานแล้วกู้คืนได้จาก “รวมงานประวัติ”');
  }
};
function commentsMarkup(id){return data.comments.filter(c=>c.taskId===id).map(c=>`<div class="comment">${esc(c.text)}<small>${esc(c.actor||'ผู้ดูแลในเครื่อง')} · ${new Date(c.time||c.createdAt||Date.now()).toLocaleString('th-TH')}</small></div>`).join('')||'<p class="field-note" style="margin-bottom:12px">ยังไม่มีบันทึกการอัปเดต</p>'}
function activityMarkup(a){return `<div class="activity-item"><span class="activity-icon">${icon('activity')}</span><div><strong>${esc(a.action)} · ${esc(a.title)}</strong><small>${esc(a.actor)} · ${new Date(a.time).toLocaleString('th-TH')}</small></div></div>`}
async function saveRecord(form){const {kind,id,version}=modalContext;const payload=Object.fromEntries(new FormData(form));form.querySelectorAll('input[type=checkbox]').forEach(c=>payload[c.name]=c.checked);form.querySelectorAll('input[type=number]').forEach(c=>payload[c.name]=c.value===''?null:Number(c.value));if(kind==='departments'&&payload.archived&&id){const linked=['tasks','budget','materials','metrics','members','notes','outcomes','carbon'].flatMap(type=>(data[type]||[]).filter(row=>row.department===id).map(row=>type));if(linked.length){toast('ย้ายงาน งบ และรายการอื่นไปฝ่ายใหม่ก่อนพักใช้งาน');return;}}if(kind==='budget'&&id&&payload.status==='ยกเลิก'){const row=data.budget.find(item=>item.id===id);if(row?.status!=='ยกเลิก'&&!budgetCanRemove(row)){$('#form-error').textContent='รายการนี้มีประวัติใช้จ่ายหรือบิล จึงลบจากงบไม่ได้';return;}}if(id)payload.version=version;const btn=$('#save-record');btn.disabled=true;btn.textContent='กำลังบันทึก…';$('#form-error').textContent='';try{await api(`/api/records/${kind}${id?'/'+encodeURIComponent(id):''}`,{method:id?'PATCH':'POST',body:JSON.stringify(payload)});$('#editor').close();modalContext=null;await refresh();toast('บันทึกแล้ว · ข้อมูลอัปเดตถึงทุกแท็บ')}catch(e){$('#form-error').textContent=e.status===409?'มีการแก้ไขรายการนี้จากอีกแท็บ ข้อมูลที่กรอกยังอยู่ กรุณาคัดลอกข้อความสำคัญ ปิดแล้วเปิดรายการใหม่ก่อนบันทึก':e.message;btn.disabled=false;btn.innerHTML=icon('check')+'บันทึก'}}
document.addEventListener('click',async e=>{const bookLink=e.target.closest('[data-sign-book]');if(bookLink){signingBook=bookLink.dataset.signBook==='summary'?'summary':'proposal';if(signingBook==='summary')summaryStep='generate';else bookStep='generate';}if(e.target.closest('a.evaluation-evidence'))return;if(e.target.closest('.skip-link')){e.preventDefault();$('#main')?.focus();return;}const el=e.target.closest('[data-action]');if(!el)return;const {action,kind,id,value}=el.dataset;if(action.startsWith('sign-')){await signingAction(action,el);return;}if(action.startsWith('proposal-')){await bookAction(action,el);return;}if(action.startsWith('summary-')){await summaryAction(action,el);return;}if(action==='evaluation-view'){evaluationView=value;render()}if(action==='aar-view'){aarView=value;render()}if(action==='flow-zoom'){flowZoom=value==='reset'?1:Math.max(.7,Math.min(1.4,Math.round((flowZoom+Number(value))*10)/10));render()}if(action==='flow-page'){flowPage=Math.max(0,flowPage+Number(value));render()}if(action==='flow-expand'){flowExpanded.has(id)?flowExpanded.delete(id):flowExpanded.add(id);render()}if(action==='aar-action'){await createAarAction(id,el);return;}if(action==='edit')openEditor(kind,id);if(action==='new')openEditor(kind);if(action==='close-dialog'){$('#editor').close();modalContext=null;}if(action==='menu'){$('.sidebar')?.classList.toggle('open');$('.mobile-shade')?.classList.toggle('open')}if(action==='task-view'){taskView=value;render()}if(action==='overview-tab'){overviewTab=value;render()}if(action==='task-page'){taskPage+=Number(value);render()}if(action==='department-tasks'){e.preventDefault();taskFocus='';taskDueFilter='';tasksBucket='pending';departmentFilter=id;query='';statusFilter='';phaseFilter='';taskPage=0;flowPage=0;go('tasks',true)}if(action==='month'){calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+Number(value),1);render()}if(action==='notifications')go('inbox')});
document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key==='k'){e.preventDefault();$('#global-search input')?.focus()}if(['Enter',' '].includes(e.key)&&(e.target.classList.contains('task-list-row')||e.target.classList.contains('table-row'))){e.preventDefault();e.target.click()}});
document.addEventListener('change',e=>{if(e.target.id==='remember-device-setting'){Cloud.setRememberDevice(e.target.checked);toast(e.target.checked?'อุปกรณ์นี้จะจำการเข้าสู่ระบบ':'ปิดการจำการเข้าสู่ระบบแล้ว');return;}if(e.target.matches('[data-proposal-photo-upload]')){uploadProposalPhotos(e.target);return;}if(e.target.id==='proposal-budget-file'){importBookFile('budget',e.target.files?.[0]);return;}if(e.target.id==='summary-eval-file'){importBookFile('evaluation',e.target.files?.[0]);return;}if(e.target.id==='summary-evalproj-file'){importBookFile('evalproj',e.target.files?.[0]);return;}if(e.target.id==='summary-photo-file'){uploadSummaryPhotos(e.target.files);return;}if(e.target.id==='summary-import-file'){importSummary(e.target.files?.[0]);return;}if(e.target.closest('#summary-form')){summaryDirty=true;summaryRevision++;summaryLocal=collectSummary($('#summary-form'),summaryLocal);return;}if(e.target.id==='proposal-import-file'){importBook(e.target.files?.[0]);return;}if(e.target.matches('[data-book-field$=".columns"]')){const second=e.target.closest('[data-proposal-photo-row]')?.querySelector('.book-photo-slot:nth-child(2)');if(second){second.hidden=e.target.value!=='2';if(second.hidden)second.querySelector('select').value='';}const upload=e.target.closest('[data-proposal-photo-row]')?.querySelector('[data-proposal-photo-upload]');if(upload)upload.multiple=e.target.value==='2';}if(e.target.closest('#proposal-form')){bookDirty=true;bookRevision++;bookLocal=collectProposal($('#proposal-form'),bookLocal);return;}if(e.target.id==='filter-department')departmentFilter=e.target.value;else if(e.target.id==='filter-status'){statusFilter=e.target.value;if(statusFilter==='done'){tasksBucket='done';taskFocus='';}else if(statusFilter==='cancel'){tasksBucket='all';taskFocus='';}else if(statusFilter)tasksBucket='pending';}else if(e.target.id==='filter-phase')phaseFilter=e.target.value;else if(e.target.id==='archive-toggle')showArchive=e.target.checked;else return;taskPage=0;flowPage=0;render()});
let searchTimer;document.addEventListener('input',e=>{if(e.target.closest('#summary-form')){summaryDirty=true;summaryRevision++;summaryLocal=collectSummary($('#summary-form'),summaryLocal);return;}if(e.target.closest('#proposal-form')){bookDirty=true;bookRevision++;return;}if(e.target.id!=='filter-search')return;query=e.target.value;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{const pos=e.target.selectionStart;taskPage=0;flowPage=0;render();const input=$('#filter-search');input?.focus();input?.setSelectionRange(pos,pos)},260)});
document.addEventListener('submit',async e=>{if(e.target.matches('[data-slot-form]')){e.preventDefault();const slot=data.signing.slots.find(s=>s.id===e.target.dataset.slotForm);if(!slot)return;const values=Object.fromEntries(new FormData(e.target));try{await Cloud.saveSigningSlot({...slot,...values});await refresh();toast('บันทึกผู้ลงนามแล้ว');}catch(error){toast(error.message)}return;}if(e.target.id==='summary-form'){e.preventDefault();if(await saveSummary()){render();toast('บันทึกเล่มสรุปแล้ว')}return;}if(e.target.id==='proposal-form'){e.preventDefault();if(await saveBook()){render();toast('บันทึกแบบร่างเล่มแล้ว')};return;}if(e.target.id==='record-form'){e.preventDefault();await saveRecord(e.target)}if(e.target.id==='global-search'){e.preventDefault();query=new FormData(e.target).get('search');taskFocus='';taskDueFilter='';departmentFilter='';statusFilter='';phaseFilter='';taskPage=0;flowPage=0;go('tasks',true)}if(e.target.id==='comment-form'){e.preventDefault();const input=e.target.elements.text,button=e.target.querySelector('button'),draft=input.value;button.disabled=true;try{await api('/api/comments',{method:'POST',body:JSON.stringify({taskId:modalContext.id,text:draft})});data=await api('/api/state');input.value='';$('#comments-list').innerHTML=commentsMarkup(modalContext.id);toast('เพิ่มบันทึกแล้ว')}catch(err){toast(err.message)}finally{button.disabled=false}}});
window.addEventListener('hashchange',()=>{const next=location.hash.slice(1);if(route==='summary'&&summaryDirty){summaryLocal=collectSummary($('#summary-form'),summaryLocal);}if(route==='proposal'&&bookDirty){bookLocal=collectProposal($('#proposal-form'),bookLocal);}if(next!==route&&!keepFilters){query='';statusFilter='';phaseFilter='';departmentFilter='';budgetCategoryFilter='';taskFocus='';taskDueFilter='';taskPage=0;}keepFilters=false;render();window.scrollTo(0,0);if(next==='budget'&&Cloud.active()&&Cloud.profile()?.role==='owner'&&data?.ownerExpenseBaseline===null)refresh().catch(error=>toast('โหลดยอดเดิมไม่สำเร็จ: '+error.message));});
$('#editor').addEventListener('cancel',()=>{modalContext=null});
function embeddedBookCompletion(book){
  const proposal=book==='proposal',person=Cloud.active()?Cloud.profile():null;
  const actions=proposal?`<button type="button" class="btn primary" data-action="proposal-docx">${icon('download')} ดาวน์โหลด Word</button><button type="button" class="btn secondary" data-action="proposal-pdf">${icon('download')} พิมพ์ / บันทึก PDF</button><button type="button" class="btn secondary" data-action="proposal-export">สำรอง JSON</button>`:`<button type="button" class="btn primary" data-action="summary-download" data-format="docx">${icon('download')} ดาวน์โหลด Word</button><button type="button" class="btn secondary" data-action="summary-download" data-format="pdf">${icon('download')} พิมพ์ / บันทึก PDF</button><button type="button" class="btn secondary" data-action="summary-export">สำรอง JSON</button>`;
  return `<div class="book-completion">${renderSigning(data,book,person,true)}<section class="panel book-final-export"><div class="embedded-signing-heading"><span class="book-phase-number">03</span><div><div class="eyebrow">EXPORT</div><h2>ตรวจไฟล์และส่งออก</h2><p>ไฟล์ Word รวมลายเซ็นเดิมไว้ แม้แก้เล่มภายหลัง โดยระบุรุ่นที่ลงนามให้ตรวจสอบได้</p></div></div><div class="book-export-actions">${actions}</div><p class="field-note">PDF จะเปิดหน้าตรวจพิมพ์ในเบราว์เซอร์ จากนั้นเลือก “บันทึกเป็น PDF” ในหน้าต่างพิมพ์</p></section></div>`;
}
function proposalPage(){try{const r=getProposalDraft(data);if(!bookDirty&&!bookBusy){bookLocal=proposalPayload(r);bookVersion=r?.version;}const page=renderProposal({...data,bookDrafts:[{...r,payloadJson:JSON.stringify(bookLocal),version:bookVersion}]},bookStep,{icon,embeddedSigning:bookStep==='generate'});const review=isAdvisor()?notice('สำหรับอาจารย์ที่ปรึกษา: อ่านเล่มได้ทุกขั้นตอนและดูตัวอย่างฉบับจริง แต่แก้ไขไม่ได้ การลงนามต้องรอเจ้าของโครงการส่งเล่มรุ่นล่าสุดและผูกบัญชีของคุณกับช่องลงนาม',null)+`<div class="book-export-actions advisor-review-actions"><button type="button" class="btn primary" data-action="proposal-pdf">${icon('file')} ดูตัวอย่างเล่ม / พิมพ์ PDF</button><button type="button" class="btn secondary" data-action="proposal-docx">${icon('download')} ดาวน์โหลด Word</button><a class="btn secondary" href="#budget">${icon('wallet')} ดูงบประมาณ</a></div>`:'';return review+(bookStep==='generate'?page+embeddedBookCompletion('proposal'):page);}catch(e){return heading('เล่มโครงการ','ตรวจสอบแบบร่าง')+notice(esc(e.message),null)+'<a class="btn" href="/api/export?kind=all" download>สำรองข้อมูลทั้งหมด</a>';}}
async function saveBook(payload){if(bookBusy)return false;const p=payload||collectProposal($('#proposal-form'),bookLocal),r=getProposalDraft(data);if(r?.payloadJson&&JSON.stringify(p)===JSON.stringify(proposalPayload(r))){bookLocal=p;bookDirty=false;return true;}bookBusy=true;const savedRevision=bookRevision;const frozen=[...document.querySelectorAll('.proposal-studio input,.proposal-studio textarea,.proposal-studio select,.proposal-studio button')].map(el=>[el,el.disabled]);for(const [el] of frozen)el.disabled=true;try{const result=await api('/api/records/bookDrafts/'+encodeURIComponent(r.id),{method:'PATCH',body:JSON.stringify({version:bookVersion,payloadJson:JSON.stringify(p)})});bookVersion=result.record.version;data.bookDrafts=[result.record];if(bookRevision===savedRevision){bookLocal=p;bookDirty=false;}else{bookDirty=true;}return true;}catch(e){toast(e.status===409?'แบบร่างมีการแก้ไขจากอีกแท็บ ข้อความของคุณยังอยู่ ส่งออก JSON เก็บไว้ก่อนโหลดใหม่':e.message);bookDirty=true;return false;}finally{bookBusy=false;for(const [el,disabled] of frozen)el.disabled=disabled;}}
function downloadBlob(blob,name){const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
async function printBookFromCurrent(book){
  if(typeof BroadcastChannel==='undefined'){toast('เบราว์เซอร์นี้ยังไม่รองรับหน้าพิมพ์ PDF กรุณาใช้ Chrome, Safari หรือ Edge รุ่นใหม่');return;}
  const token=crypto.randomUUID(),channel=new BroadcastChannel(`rsa46-book-print-${token}`);
  let ready=false,bytes=null;
  const send=()=>{if(ready&&bytes){channel.postMessage({type:'docx',bytes});bytes=null;}};
  channel.onmessage=event=>{if(event.data?.type==='ready'){ready=true;send();}if(event.data?.type==='rendered')channel.close();};
  const preview=window.open(`/book-print.html#${token}`,'_blank');
  if(!preview){channel.close();toast('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาตป๊อปอัปสำหรับเว็บนี้');return;}
  try{
    const proposal=book==='proposal';
    const currentProposal=proposal?(isAdvisor()?proposalPayload(getProposalDraft(data)):collectProposal($('#proposal-form'),bookLocal)):null;
    if(currentProposal?.budget?.fundingMode==='split'){
      const issue=proposalBudgetSummary(currentProposal.budget).fundingIssues[0];
      if(issue)throw new Error(issue);
    }
    const saved=isAdvisor()?Boolean(proposal?getProposalDraft(data)?.version:getSummaryDraft(data)?.version):proposal?await saveBook(currentProposal):await saveSummary(collectSummary($('#summary-form'),summaryLocal));
    if(!saved)throw new Error('บันทึกเล่มไม่สำเร็จ โปรดตรวจข้อมูลก่อนส่งออก');
    toast('กำลังจัดหน้าเอกสารสำหรับ PDF…');
    const response=await fetch('/api/book/export',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:proposal?bookVersion:summaryVersion,book,format:'docx'})});
    if(!response.ok){const error=await response.json().catch(()=>({}));throw new Error(error.error||'สร้างเอกสารไม่สำเร็จ');}
    bytes=await response.arrayBuffer();send();
  }catch(error){channel.postMessage({type:'error',message:error.message});toast(error.message);}
}
document.addEventListener('click',event=>{
  if(!Cloud.active())return;
  const button=event.target.closest('[data-action="proposal-pdf"],[data-action="summary-download"][data-format="pdf"]');
  if(!button)return;
  event.preventDefault();event.stopImmediatePropagation();
  printBookFromCurrent(button.dataset.action==='proposal-pdf'?'proposal':'summary');
},true);
bindSroiWorkspace({getData:()=>data,render,api,refresh,toast,h:{field,select,departmentField,esc},canEdit:()=>!isAdvisor()&&!isSharedMember()&&(!Cloud.active()||Cloud.profile()?.role==='owner'||(Cloud.profile()?.role==='secretary'&&secretaryCan('evaluation')))});
function cloudCsv(kind){
  const fields={tasks:['id','title','status','priority','department','phase','due','owner','blocked','blocker','dependency','plan','evidenceUrl','archived'],budget:['id','title','department','category','subgroup','quantity','unit','unitPrice','planned','actual','actualDate','status','notes','evidenceUrl'],materials:['id','title','department','required','received','used','returned','unit','status','method','location','notes']}[kind];
  if(!fields)throw new Error('ชนิดข้อมูลส่งออกไม่ถูกต้อง');
  const cell=value=>{let result=value===null||value===undefined?'':String(value);if(/^[\s\u0000-\u001f]*[=+@-]/.test(result))result="'"+result;return '"'+result.replaceAll('"','""')+'"';};
  return '\uFEFF'+[fields,...(data[kind]||[]).map(row=>fields.map(field=>kind==='budget'&&field==='category'?budgetCategory(row[field]):row[field]))].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
document.addEventListener('click',event=>{
  if(!Cloud.active())return;
  const exportLink=event.target.closest('a[href^="/api/export?"]');
  if(!exportLink)return;
  event.preventDefault();
  const kind=new URL(exportLink.href).searchParams.get('kind');
  if(kind==='all')downloadBlob(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'R-SA-Sci46-backup.json');
  else downloadBlob(new Blob([cloudCsv(kind)],{type:'text/csv;charset=utf-8'}),`R-SA-Sci46-${kind}.csv`);
});
document.addEventListener('click',event=>{if(event.target.closest('[data-action="cloud-backup"]')&&Cloud.active())downloadBlob(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'R-SA-Sci46-backup.json');});
async function signingAction(action,el){
  if(action==='sign-book'){signingBook=el.dataset.value==='summary'?'summary':'proposal';render();return;}
  if(action==='sign-clear'){signaturePad?.clear();return;}
  if(!Cloud.active()||!data.signing?.available){toast('กรุณาเข้าสู่ระบบและเปิดฐานข้อมูลลงนามก่อน');return;}
  try{
    if(action==='sign-save'){
      const image=signaturePad?.image();if(!image){toast('กรุณาวาดลายเซ็นก่อนบันทึก');return;}
      if(!confirm('บันทึกลายเซ็นนี้ไว้ในบัญชีของคุณ? การบันทึกยังไม่ใช่การอนุมัติเล่ม'))return;
      await Cloud.saveSignature(image);signaturePad?.clear();await refresh();toast('บันทึกลายเซ็นส่วนตัวแล้ว');return;
    }
    if(action.startsWith('sign-add-')){
      const slot_kind=action.slice('sign-add-'.length);
      if(!['responsible','president','advisor'].includes(slot_kind))return;
      const existing=data.signing.slots.filter(s=>s.book_kind===signingBook&&s.slot_kind===slot_kind);
      if(slot_kind==='president'&&existing.length){toast('มีช่องนี้แล้ว');return;}
      const position=slot_kind==='president'?0:Math.max(-1,...existing.map(s=>s.position))+1;
      await Cloud.saveSigningSlot({book_kind:signingBook,slot_kind,position,position_title:slot_kind==='president'?'นายกสโมสรนักศึกษาคณะวิทยาศาสตร์':slot_kind==='advisor'?'อาจารย์ที่ปรึกษาโครงการ':'ผู้รับผิดชอบโครงการ'});
      await refresh();toast('เพิ่มช่องลงนามแล้ว');return;
    }
    if(action==='sign-approve'){
      const slot=data.signing.slots.find(s=>s.id===el.dataset.id&&s.book_kind===signingBook);
      const draft=signingBook==='proposal'?getProposalDraft(data):getSummaryDraft(data);
      if(!slot||!draft)throw new Error('ไม่พบช่องลงนามหรือแบบร่าง');
      const text=`คุณได้ตรวจเล่ม${signingBook==='proposal'?'เสนอโครงการ':'สรุปโครงการ'}รุ่น ${draft.version} แล้ว และยืนยันใช้ลายเซ็นที่ฝากไว้เพื่ออนุมัติในชื่อ ${slot.display_name||Cloud.profile().name} ใช่หรือไม่? ระบบจะบันทึกวันที่และเวลาที่กด`;
      if(!confirm(text))return;
      el.disabled=true;await Cloud.approveSigningSlot(slot.id,draft.version);await refresh();toast('อนุมัติและบันทึกเวลาลงนามแล้ว');return;
    }
    if(action==='sign-revoke'){
      const approval=data.signing.approvals.find(row=>row.id===el.dataset.id&&!row.revoked_at);
      if(!approval)throw new Error('ไม่พบการอนุมัติที่ยังมีผล');
      const reason=prompt(`ระบุเหตุผลที่ยกเลิกการอนุมัติของ ${approval.display_name} (เล่มรุ่น ${approval.draft_version})`);
      if(reason===null)return;
      const detail=reason.trim();
      if(detail.length<3||detail.length>500)throw new Error('กรุณาระบุเหตุผล 3–500 ตัวอักษร');
      el.disabled=true;await Cloud.revokeSigningApproval(approval.id,detail);await refresh();toast('ยกเลิกการอนุมัติแล้ว ประวัติยังคงอยู่');return;
    }
  }catch(error){toast(error.message);el.disabled=false;}
}
document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-action="access-approve"],[data-action="access-reject"]');
  if(!button)return;
  const request=data?.accessRequests?.find(item=>item.user_id===button.dataset.id&&item.status==='pending');
  if(!request)return;
  const approve=button.dataset.action==='access-approve';
  const role=button.closest('.access-request')?.querySelector('select[name="role"]')?.value||'member';
  if(!confirm(`${approve?'อนุมัติ':'ไม่อนุมัติ'} ${request.display_name} (${request.email})? ${approve?'บัญชีนี้จะเข้าถึงข้อมูลโครงการได้':''}`))return;
  button.disabled=true;
  try{await Cloud.decideAccess(request.user_id,approve,role);await refresh();toast(approve?'อนุมัติสมาชิกแล้ว':'ไม่อนุมัติคำขอแล้ว');}
  catch(error){toast(error.message);button.disabled=false;}
});
document.addEventListener('submit',async event=>{
  if(event.target.id!=='cloud-password-form')return;
  event.preventDefault();
  const form=event.target,button=form.querySelector('button'),password=String(new FormData(form).get('password')||'');
  button.disabled=true;
  try{await Cloud.setPassword(password);form.reset();toast('บันทึกรหัสผ่านแล้ว ครั้งหน้าสามารถเข้าใช้ด้วยอีเมลและรหัสผ่านนี้');}
  catch(error){toast(error.message);}finally{button.disabled=false;}
});
async function bookAction(action,el){if(bookBusy)return;try{if(action==='proposal-reload'){if(bookDirty&&!confirm('ทิ้งข้อความที่ยังไม่บันทึก แล้วโหลดแบบร่างล่าสุด? ควรสำรอง JSON ก่อน'))return;const latest=await api('/api/state');data=latest;bookDirty=false;bookLocal=null;bookRevision++;render();toast('โหลดแบบร่างล่าสุดแล้ว');return;}if(action==='proposal-budget-import'){$('#proposal-budget-file').click();return;}if(action==='proposal-import'){$('#proposal-import-file').click();return;}let p=$('#proposal-form')?collectProposal($('#proposal-form'),bookLocal):bookLocal;if(action==='proposal-export'){downloadBlob(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}),'R-SA-Sci46-draft.json');toast('ส่งออกแบบร่าง JSON แล้ว');return;}if(action==='proposal-add-row'||action==='proposal-remove-row')p=editProposalRows(p,el.dataset.path,action==='proposal-remove-row'?Number(el.dataset.index):null,el.dataset.blockKind,el.dataset.insertAfter??null);if(action==='proposal-table-resize')p=resizeActivityTable(p,Number(el.dataset.activity),Number(el.dataset.block),el.dataset.axis,Number(el.dataset.delta));if(action==='proposal-pull'){if(!confirm('ดึงข้อมูลปัจจุบันจากเว็บเพื่อแทนที่ส่วนนี้ในเล่ม? ข้อมูลส่วนอื่นจะยังอยู่'))return;p=mergeWorkspaceProposal(p,data,el.dataset.section);}if((action==='proposal-docx'||action==='proposal-pdf')&&p.budget.fundingMode==='split'){const issue=proposalBudgetSummary(p.budget).fundingIssues[0];if(issue)throw new Error(issue);}if(!await saveBook(p))return;if(action==='proposal-step')bookStep=el.dataset.step;if(action==='proposal-docx'||action==='proposal-pdf'){const format=action==='proposal-pdf'?'pdf':'docx';el.disabled=true;toast('กำลังจัดรูปเล่ม…');const res=await fetch('/api/book/export',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:bookVersion,book:'proposal',format})});if(!res.ok){const error=await res.json();throw new Error(error.error||'สร้างเอกสารไม่สำเร็จ');}downloadBlob(await res.blob(),`R-SA-Sci46-proposal-draft.${format}`);toast('สร้างเอกสารแล้ว · กรุณาตรวจแบบร่างก่อนใช้งาน');}render();}catch(e){toast(e.message);el.disabled=false;}}
document.addEventListener('paste',event=>{
  const input=event.target.closest('[data-activity-table-paste]');if(!input||isAdvisor())return;
  event.preventDefault();
  try{
    const [activityIndex,blockIndex]=input.dataset.activityTablePaste.split('.').map(Number);
    const cells=parsePastedActivityTable(event.clipboardData?.getData('text/plain'),event.clipboardData?.getData('text/html'));
    const p=collectProposal($('#proposal-form'),bookLocal),block=p.activityDetails?.[activityIndex]?.imageRows?.[blockIndex];
    if(block?.kind!=='table')throw new Error('ไม่พบตารางกิจกรรม กรุณาโหลดหน้าใหม่');
    block.cells=cells;bookLocal=p;bookDirty=true;bookRevision++;render();
    document.querySelector(`[data-activity-table="${activityIndex}.${blockIndex}"] .book-activity-grid input`)?.focus();
    toast(`สร้างตาราง ${cells.length} แถว × ${cells[0].length} คอลัมน์แล้ว · กดบันทึกเล่มเพื่อยืนยัน`);
  }catch(error){toast(error.message);}
});
async function uploadProposalPhotos(input){
  if(isAdvisor()){toast('บัญชีอาจารย์อ่านเล่มได้อย่างเดียว');return;}
  const files=[...(input.files||[])],indexes=String(input.dataset.proposalPhotoUpload||'').split('.').map(Number);
  if(!files.length||indexes.length!==2||indexes.some(x=>!Number.isSafeInteger(x)))return;
  input.disabled=true;
  try{
    const p=collectProposal($('#proposal-form'),bookLocal),row=p.activityDetails?.[indexes[0]]?.imageRows?.[indexes[1]];
    if(!row)throw new Error('ไม่พบแถวภาพ กรุณาโหลดหน้าใหม่');
    const columns=Number(row.columns)===2?2:1;
    if(files.length>columns)throw new Error(`แถวนี้รับได้สูงสุด ${columns} ภาพ`);
    if(proposalPhotoIds(p).length+files.length>30)throw new Error('เล่มโครงการใส่ภาพได้สูงสุด 30 ภาพ');
    const replaceWholeRow=files.length===columns;
    for(const [fileIndex,file] of files.entries()){
      if(!['image/jpeg','image/png'].includes(file.type)||file.size>8*1024*1024)throw new Error('ภาพต้องเป็น JPEG หรือ PNG ไม่เกิน 8 MB');
      const response=await fetch('/api/book/photos',{method:'POST',headers:{'Content-Type':file.type,'X-File-Name':encodeURIComponent(file.name)},body:file});
      const body=await response.json();
      if(!response.ok)throw new Error(body.error||'อัปโหลดภาพไม่สำเร็จ');
      const photo=body.record;
      data.bookPhotos=[...(data.bookPhotos||[]),photo];
      const slot=replaceWholeRow?fileIndex:row.photos.findIndex((id,i)=>i<columns&&!id);
      row.photos[slot<0?0:slot]=photo.id;
    }
    bookLocal=p;bookDirty=true;bookRevision++;
    if(await saveBook(p)){render();toast('เพิ่มภาพลงรายละเอียดกิจกรรมแล้ว');}
  }catch(error){toast(error.message);render();}
  finally{input.disabled=false;}
}
async function importBook(file){if(!file)return;try{if(file.size>150000)throw new Error('ไฟล์ต้องไม่เกิน 150 KB');if(!confirm('นำเข้าแบบร่างใหม่แทนข้อมูลปัจจุบัน? ควรส่งออก JSON เก็บไว้ก่อน'))return;const p=proposalPayload({payloadJson:await file.text()});for(const [step] of proposalSteps)renderProposal({bookDrafts:[{payloadJson:JSON.stringify(p)}]},step,{icon});if(await saveBook(p)){bookStep='title';render();toast('นำเข้าแบบร่างแล้ว');}}catch(e){toast('นำเข้าไม่ได้: '+e.message);}}
document.addEventListener('click',async event=>{
  if(!isAdvisor())return;
  const button=event.target.closest('[data-action^="proposal-"],[data-action^="summary-"]');
  if(!button)return;
  event.preventDefault();event.stopImmediatePropagation();
  const action=button.dataset.action;
  if(action==='proposal-step'){bookStep=button.dataset.step;render();return;}
  if(action==='summary-step'){summaryStep=button.dataset.step;render();return;}
  if(action!=='proposal-docx'&&action!=='summary-download'){toast('บัญชีอาจารย์อ่านเล่มได้อย่างเดียว');return;}
  if(action==='summary-download'&&button.dataset.format!=='docx'){toast('PDF ออนไลน์ยังไม่พร้อม กรุณาดาวน์โหลด Word แล้วบันทึกเป็น PDF');return;}
  const book=action==='proposal-docx'?'proposal':'summary';
  const version=book==='proposal'?getProposalDraft(data)?.version:getSummaryDraft(data)?.version;
  if(!version){toast('ยังไม่มีเล่มที่บันทึกแล้ว');return;}
  button.disabled=true;
  try{const response=await fetch('/api/book/export',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({book,version,format:'docx'})});if(!response.ok){const error=await response.json();throw new Error(error.error||'สร้างเอกสารไม่สำเร็จ');}downloadBlob(await response.blob(),`R-SA-Sci46-${book}-review.docx`);toast('ดาวน์โหลดเล่มสำหรับตรวจแล้ว');}
  catch(error){toast(error.message);}finally{button.disabled=false;}
},true);
document.addEventListener('submit',event=>{if(isAdvisor()&&['proposal-form','summary-form','record-form','global-search'].includes(event.target.id)){event.preventDefault();event.stopImmediatePropagation();toast('บัญชีอาจารย์อ่านเล่มได้อย่างเดียว');}},true);
document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-action="book-send-signing"]');
  if(!button)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(Cloud.profile()?.role!=='owner'){toast('เฉพาะเจ้าของโครงการส่งเล่มได้');return;}
  const book=button.dataset.book;
  const draft=book==='proposal'?getProposalDraft(data):getSummaryDraft(data);
  if(!draft)return;
  const label=book==='proposal'?'เล่มเสนอโครงการ':'เล่มสรุปโครงการ';
  if(!confirm(`ส่ง${label}รุ่น ${draft.version} ให้บัญชีที่ผูกช่องลงนามตรวจและอนุมัติ? หากแก้เล่มภายหลังลายเซ็นเดิมจะยังอยู่พร้อมประวัติการแก้`))return;
  button.disabled=true;
  try{await Cloud.submitBookForSigning(book,draft.version);await refresh();toast('ส่งเล่มให้ผู้ลงนามแล้ว · จะแสดงในกล่องงานของแต่ละบัญชี');}
  catch(error){toast(error.message);button.disabled=false;}
},true);
function summaryPage(){try{const r=getSummaryDraft(data);if(!summaryDirty&&!summaryBusy){summaryLocal=summaryPayload(r);summaryVersion=r?.version;}const page=renderSummary(data,summaryStep,proposalPayload(getProposalDraft(data)),icon,summaryLocal,{embeddedSigning:summaryStep==='generate'});const review=isAdvisor()?notice('สำหรับอาจารย์ที่ปรึกษา: เล่มสรุปนี้อ่านอย่างเดียว ตรวจฉบับล่าสุดก่อนอนุมัติลายเซ็น',null):'';return review+(summaryStep==='generate'?page+embeddedBookCompletion('summary'):page);}catch(e){return heading('เล่มสรุปโครงการ','ตรวจสอบแบบร่าง')+notice(esc(e.message),null)+'<a class="btn" href="/api/export?kind=all" download>สำรองข้อมูลทั้งหมด</a>';}}
async function saveSummary(payload){if(summaryBusy)return false;const p=payload||collectSummary($('#summary-form'),summaryLocal),r=getSummaryDraft(data);if(JSON.stringify(p)===r?.payloadJson){summaryLocal=p;summaryDirty=false;return true;}summaryBusy=true;const revision=summaryRevision;const frozen=[...document.querySelectorAll('.proposal-studio input,.proposal-studio textarea,.proposal-studio button')].map(el=>[el,el.disabled]);for(const [el] of frozen)el.disabled=true;try{const result=await api('/api/records/summaryDrafts/'+encodeURIComponent(r.id),{method:'PATCH',body:JSON.stringify({version:summaryVersion,payloadJson:JSON.stringify(p)})});summaryVersion=result.record.version;data.summaryDrafts=[result.record];if(revision===summaryRevision){summaryLocal=p;summaryDirty=false;}else summaryDirty=true;return true;}catch(e){toast(e.status===409?'แบบร่างมีการแก้ไขจากอีกแท็บ โปรดสำรอง JSON ก่อนโหลดใหม่':e.message);summaryDirty=true;return false;}finally{summaryBusy=false;for(const [el,disabled] of frozen)el.disabled=disabled;}}
async function summaryAction(action,el){if(summaryBusy)return;try{if(action==='summary-reload'){if(summaryDirty&&!confirm('ทิ้งข้อความที่ยังไม่บันทึกแล้วโหลดฉบับล่าสุด?'))return;data=await api('/api/state');summaryDirty=false;summaryLocal=null;summaryRevision++;render();return;}if(action==='summary-eval-import'){$('#summary-eval-file').click();return;}if(action==='summary-evalproj-import'){$('#summary-evalproj-file').click();return;}if(action==='summary-import'){$('#summary-import-file').click();return;}let s=$('#summary-form')?collectSummary($('#summary-form'),summaryLocal):summaryLocal;if(action==='summary-export'){downloadBlob(new Blob([JSON.stringify(s,null,2)],{type:'application/json'}),'R-SA-Sci46-summary-draft.json');return;}if(action==='summary-photo-remove')s.photos=(s.photos||[]).filter(id=>id!==el.dataset.id);if(action==='summary-add'||action==='summary-remove')s=editSummaryRows(s,el.dataset.path,Number(el.dataset.index),action==='summary-add');if(action==='summary-pull'){if(!confirm('ดึงข้อมูลที่บันทึกในเว็บมาแทนส่วนนี้ของเล่มสรุป? ส่วนอื่นยังอยู่'))return;s=pullWorkspaceSummary(s,data,el.dataset.section);}if(action==='summary-sync'){if(!confirm('เติมชื่อผู้รับผิดชอบจากเล่มเสนอในช่องที่ยังว่าง?'))return;s=syncSummary(s,proposalPayload(getProposalDraft(data)));}if(!await saveSummary(s))return;if(action==='summary-step')summaryStep=el.dataset.step;if(action==='summary-download'){el.disabled=true;toast('กำลังสร้างเล่มสรุป…');const format=el.dataset.format||'docx';const response=await fetch('/api/book/export',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:summaryVersion,book:'summary',format})});if(!response.ok){const error=await response.json();throw new Error(error.error||'สร้างเอกสารไม่สำเร็จ');}downloadBlob(await response.blob(),`R-SA-Sci46-summary-draft.${format}`);toast('สร้างเล่มสรุปแล้ว กรุณาตรวจแบบร่าง');}render();}catch(e){toast(e.message);el.disabled=false;}}
async function importSummary(file){if(!file)return;try{if(file.size>150000)throw new Error('ไฟล์ต้องไม่เกิน 150 KB');if(!confirm('นำเข้าแบบร่างใหม่แทนฉบับปัจจุบัน? ควรสำรอง JSON ก่อน'))return;const p=summaryPayload({payloadJson:await file.text()});if(await saveSummary(p)){summaryStep='cover';render();toast('นำเข้าเล่มสรุปแล้ว');}}catch(e){toast('นำเข้าไม่ได้: '+e.message);}}
async function uploadSummaryPhotos(files){if(!files?.length)return;try{let summary=collectSummary($('#summary-form'),summaryLocal);if((summary.photos||[]).length+files.length>40)throw new Error('เล่มสรุปใส่ภาพได้สูงสุด 40 ภาพ');for(const file of files){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw new Error('ภาพต้องเป็น JPEG, PNG หรือ WebP ไม่เกิน 8 MB');const response=await fetch('/api/book/photos',{method:'POST',headers:{'Content-Type':file.type,'X-File-Name':encodeURIComponent(file.name)},body:file});const body=await response.json();if(!response.ok)throw new Error(body.error||'อัปโหลดภาพไม่สำเร็จ');summary.photos=[...(summary.photos||[]),body.record.id];}data=await api('/api/state');summaryLocal=summary;summaryDirty=true;summaryRevision++;if(await saveSummary(summary)){render();toast('เพิ่มภาพลงเล่มสรุปแล้ว');}}catch(error){toast(error.message);}}
async function importBookFile(type,file){if(!file)return;try{if(file.size>5*1024*1024)throw new Error('ไฟล์ต้องไม่เกิน 5 MB');const mime=type==='evalproj'?'application/json':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';const headers={'Content-Type':mime,...(Cloud.active()?await Cloud.authorizationHeader():{})};const response=await fetch('/api/book/import?type='+type,{method:'POST',headers,body:file});const result=await response.json();if(!response.ok)throw new Error(result.error||'อ่านไฟล์ไม่ได้');const warnings=(result.warnings||[]).join('\n');if(type==='budget'){if(!result.categories?.length)throw new Error(warnings||'ไม่พบรายการงบ');if(!confirm(`นำเข้า ${result.categories.length} หมวดมาแทนรายการงบในเล่ม?\n${warnings}`))return;const proposal=collectProposal($('#proposal-form'),bookLocal);proposal.budget.categories=result.categories;if(await saveBook(proposal)){render();toast('นำเข้างบจาก Excel แล้ว · โปรดตรวจยอดรวมอีกครั้ง');}}else{if(!result.general?.length&&!result.sections?.length&&!result.sdgRows?.length)throw new Error(warnings||'ไม่พบข้อมูลประเมิน');if(!confirm(`นำเข้าผลประเมินจากไฟล์มาแทนส่วนประเมินในเล่มสรุป?\n${warnings}`))return;const summary=collectSummary($('#summary-form'),summaryLocal);summary.evaluation={respondents:result.respondents??summary.evaluation.respondents,general:result.general||[],sections:result.sections||[],sdgRows:result.sdgRows||[]};if(await saveSummary(summary)){render();toast('นำเข้าผลประเมินแล้ว');}}}catch(error){toast('นำเข้าไม่ได้: '+error.message);}}
async function createAarAction(id,button){const n=data.notes.find(x=>x.id===id);if(!n?.nextStep)return;button.disabled=true;try{const result=await api('/api/notes/'+encodeURIComponent(id)+'/action',{method:'POST',body:JSON.stringify({version:n.version,title:n.nextStep.slice(0,300),owner:n.owner,department:n.department,due:n.due})});await refresh();toast('สร้างงานติดตามและเชื่อมกับ AAR แล้ว');openEditor('tasks',result.record.id);}catch(e){toast(e.message);button.disabled=false;}}
window.addEventListener('beforeunload',e=>{if(bookDirty||bookBusy||summaryDirty||summaryBusy){e.preventDefault();e.returnValue='';}});
async function importDocumentIfNeeded(){
  if(documentImportAttempted||!Cloud.active()||Cloud.profile()?.role!=='owner')return;
  const draft=getProposalDraft(data);if(!draft)return;
  const current=proposalPayload(draft);if(current._rsa?.documentImport==='2.2-complete')return;
  documentImportAttempted=true;
  try{
    const response=await browserFetch('/api/project-document',{cache:'no-store',headers:await Cloud.authorizationHeader()});if(!response.ok)throw new Error('ไม่พบข้อมูลเล่มแนบ');
    const source=await response.json();if(!source?.activities)return;const next=mergeProjectDocument(current,source,{shiftDays:0});
    await api('/api/records/bookDrafts/'+encodeURIComponent(draft.id),{method:'PATCH',body:JSON.stringify({version:draft.version,payloadJson:JSON.stringify(next)})});
    await refresh();toast('นำเข้าเนื้อหาเล่มแนบแล้ว · งบในเล่มคงเดิม');
  }catch(error){toast('นำเข้าเนื้อหาเล่มแนบยังไม่สำเร็จ: '+error.message);}
}
async function start(){
  try{
    const cloud=await Cloud.initialize();await refresh();
    if(cloud){
      await importDocumentIfNeeded();
      Cloud.connectRealtime(markRemoteChanges,online=>{connected=online;updateLiveStatus();});
      return;
    }
    const stream=new EventSource('/api/events');
    const showConnection=updateLiveStatus;
    stream.addEventListener('connected',()=>{const was=connected;connected=true;showConnection();if(!was)markRemoteChanges();});
    stream.addEventListener('change',markRemoteChanges);
    stream.onerror=()=>{connected=false;showConnection()};
  }catch(error){$('#app').innerHTML=`<div class="boot"><span class="brand-mark">r.</span><h2>ยังเปิดพื้นที่ทำงานไม่ได้</h2><p>${esc(error.message)}</p><button class="btn primary" id="retry-load">ลองอีกครั้ง</button></div>`;$('#retry-load').onclick=start;}
}
document.addEventListener('click',e=>{if(e.target.closest('[data-action="cloud-logout"]'))Cloud.logout();});
document.addEventListener('click',event=>{const button=event.target.closest('[data-action="budget-category"]');if(!button)return;budgetCategoryFilter=button.dataset.id||'';render();document.querySelector('.finance-ledger')?.scrollIntoView({behavior:'smooth',block:'start'});});
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-action="budget-rename-open"],[data-action="budget-rename-close"]');if(!button)return;
  event.preventDefault();if(!canPlanBudget())return;
  const dialog=document.querySelector('#budget-rename-dialog');if(!dialog)return;
  if(button.dataset.action==='budget-rename-close'){dialog.close();return;}
  const oldName=budgetCategory(button.dataset.category),rows=data.budget.filter(row=>budgetCategory(row.category)===oldName);
  if(!rows.length){toast('ไม่พบหมวดนี้ กรุณาโหลดหน้าใหม่');return;}
  dialog.dataset.oldName=oldName;
  dialog.querySelector('#budget-rename-current').textContent=`ชื่อเดิม: ${oldName} · ${rows.length} รายการ`;
  dialog.querySelector('#budget-rename-name').value=oldName;
  dialog.querySelector('#budget-rename-error').textContent='';
  dialog.showModal();dialog.querySelector('#budget-rename-name').focus();
});
document.addEventListener('submit',async event=>{
  if(event.target.id!=='budget-rename-form')return;
  event.preventDefault();if(!canPlanBudget())return;
  const form=event.target,dialog=form.closest('dialog'),error=form.querySelector('#budget-rename-error'),button=form.querySelector('[type="submit"]');
  let plan;try{plan=budgetRenamePlan(data,dialog.dataset.oldName,form.elements.newName.value);}catch(cause){error.textContent=cause.message;return;}
  button.disabled=true;error.textContent='';
  try{
    await api('/api/budget/categories/rename',{method:'POST',body:JSON.stringify(plan)});
    budgetCategoryFilter=budgetCategoryFilter===plan.oldName?plan.newName:budgetCategoryFilter;
    await refresh();toast(`เปลี่ยนชื่อหมวดแล้ว ${plan.count} รายการ · ยอดและบิลเดิมอยู่ครบ`);
  }catch(cause){error.textContent=cause.status===409?'มีรายการในหมวดนี้เปลี่ยนจากอีกเครื่องแล้ว กรุณาปิดหน้าต่างและลองใหม่':cause.message;button.disabled=false;}
});
document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-action="task-archive"]');
  if(!button)return;
  event.preventDefault();
  if(!canManageTasks()){toast('บัญชีนี้ลบงานไม่ได้');return;}
  const task=data.tasks.find(row=>row.id===button.dataset.id);
  if(!task){toast('ไม่พบงาน กรุณาโหลดใหม่');return;}
  const archiving=!task.archived;
  const dependents=archiving?data.tasks.filter(row=>!row.archived&&row.id!==task.id&&taskDependencies(row).includes(task.id)).length:0;
  const aar=archiving?(data.notes||[]).filter(row=>row.relatedTaskId===task.id||row.linkedTaskId===task.id).length:0;
  const linked=dependents||aar?`\nมี ${dependents} งานที่อ้างเป็นงานก่อนหน้า และ ${aar} บันทึก AAR ที่เชื่อมอยู่ ข้อมูลเชื่อมโยงจะยังคงอยู่`:'';
  if(!confirm(archiving?`ลบ “${task.title}” ออกจากงานที่ใช้งาน?\nกู้คืนได้จาก “รวมงานประวัติ”${linked}`:`กู้คืน “${task.title}” กลับสู่งานที่ใช้งาน?`))return;
  button.disabled=true;
  try{
    await api(`/api/records/tasks/${encodeURIComponent(task.id)}`,{method:'PATCH',body:JSON.stringify({version:task.version,archived:archiving})});
    $('#editor').close();modalContext=null;
    await refresh();
    toast(archiving?'ลบงานจากรายการหลักแล้ว · กู้คืนได้':'กู้คืนงานแล้ว');
  }catch(error){$('#form-error').textContent=error.status===409?'มีคนแก้งานนี้จากอีกเครื่องแล้ว กรุณาปิดและเปิดใหม่':error.message;button.disabled=false;}
});
document.addEventListener('change',event=>{if(event.target.id!=='filter-budget-category')return;budgetCategoryFilter=event.target.value;render();});
document.addEventListener('change',event=>{if(event.target.id!=='budget-show-cancelled')return;budgetShowCancelled=event.target.checked;render();document.querySelector('.finance-ledger')?.scrollIntoView({block:'start'});});
document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-action="budget-remove"],[data-action="budget-restore"]');
  if(!button)return;
  event.preventDefault();
  if(!canPlanBudget()){toast('บัญชีนี้แก้งบประมาณไม่ได้');return;}
  const row=data.budget.find(item=>item.id===button.dataset.id);
  if(!row){toast('ไม่พบรายการงบ กรุณาโหลดใหม่');return;}
  const removing=button.dataset.action==='budget-remove';
  if(removing&&!budgetCanRemove(row,data.budgetTransfers||[])){toast('รายการนี้มีประวัติใช้จ่าย บิล หรือการถัวงบ จึงลบไม่ได้');return;}
  if(!confirm(removing?`ลบ “${row.title}” ออกจากงบที่ใช้งาน?\nยอดรวมจะปรับทันที และกู้คืนได้จาก “ดูรายการที่ลบแล้ว”`:`กู้คืน “${row.title}” กลับสู่งบที่ใช้งาน?`))return;
  button.disabled=true;
  try{
    await api(`/api/records/budget/${encodeURIComponent(row.id)}`,{method:'PATCH',body:JSON.stringify({version:row.version,status:removing?'ยกเลิก':'วางแผน'})});
    await refresh();
    toast(removing?'ลบจากงบที่ใช้งานแล้ว · กู้คืนได้':'กู้คืนรายการงบแล้ว');
  }catch(error){toast(error.status===409?'ข้อมูลเปลี่ยนจากอีกเครื่อง กรุณาโหลดรายการล่าสุด':error.message);button.disabled=false;}
});
document.addEventListener('click',event=>{const button=event.target.closest('[data-action^="calendar-"]');if(!button)return;const action=button.dataset.action;if(action==='calendar-schedule'){bookStep='schedule';go('proposal');const [day,row]=String(button.dataset.event||'').split('-');if(day!==undefined&&row!==undefined)requestAnimationFrame(()=>document.querySelector(`[data-book-field="schedule.${day}.rows.${row}.activity"]`)?.focus());return;}if(action==='calendar-view')calendarView=button.dataset.value==='month'?'month':'week';if(action==='calendar-week'){const day=new Date(`${calendarWeekStart}T12:00:00`);day.setDate(day.getDate()+Number(button.dataset.value));calendarWeekStart=[day.getFullYear(),String(day.getMonth()+1).padStart(2,'0'),String(day.getDate()).padStart(2,'0')].join('-');}if(action==='calendar-reset'){calendarWeekStart=firstScheduleDate;calendarView='week';}if(action==='calendar-open-day'){calendarWeekStart=button.dataset.date;calendarView='week';}if(action==='calendar-aar'){aarSeed={date:button.dataset.date,title:'Daily AAR · '+date(button.dataset.date),type:'daily'};openEditor('notes');return;}render();});
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-finance-view]');if(!button)return;
  financeView=button.dataset.financeView==='expenses'?'expenses':'budget';
  const sidebar=document.querySelector('.sidebar'),scroll=sidebar?.scrollTop||0;
  render();if(sidebar)document.querySelector('.sidebar').scrollTop=scroll;
});
document.addEventListener('click',event=>{if(!event.target.closest('[data-action="bill-groups-open"]'))return;financeView='expenses';expenseFilters.category=WELFARE_CATEGORY;expenseFilters.day='all';delete expenseFilters.billGroupId;render();document.querySelector('.bill-groups')?.scrollIntoView({block:'start'});});
document.addEventListener('click',event=>{const button=event.target.closest('.finance-bill-panel [data-bill-group]');if(!button||!button.dataset.billGroup)return;financeView='expenses';expenseFilters.category=WELFARE_CATEGORY;expenseFilters.day='all';expenseFilters.billGroupId=button.dataset.billGroup;expenseFilters.page=1;render();document.querySelector('.bill-groups')?.scrollIntoView({block:'start'});});
function openBillGroupManager(selectedId=''){
  if(!Cloud.active()||!data.billGroupCanManage){toast('เฉพาะบัญชีเจ้าของระบบจัดการกองบิลได้');return;}
  document.querySelector('#bill-group-manager-dialog')?.remove();
  const groups=billGroupsFor(data),summary=billGroupSummary(data.budget,groups),selected=groups.find(group=>group.id===selectedId);
  const dialog=document.createElement('dialog');dialog.id='bill-group-manager-dialog';dialog.className='bill-group-manager-dialog';
  dialog.innerHTML=`<div class="dialog-head"><div><div class="eyebrow">BILL GROUPS</div><h2>จัดการกองบิล</h2><p>เพิ่มกองหรือแก้ชื่อ สี และยอดอ้างอิง · ลบกองแล้วรายการจะไปอยู่ “ยังไม่จัดกอง” โดยยอดจ่ายไม่เปลี่ยน</p></div><button type="button" class="icon-button" data-bill-close aria-label="ปิด">×</button></div><div class="dialog-body"><div class="bill-manager-list">${summary.groups.map(group=>`<div class="bill-manager-row" style="--bill-bg:${group.bg};--bill-border:${group.border}"><span><strong>${group.id} ${esc(group.name)}</strong><small>${group.count} รายการ · ฿${money(group.total)}</small></span><button type="button" class="btn compact" data-bill-edit="${group.id}">แก้ไข</button><button type="button" class="btn compact finance-remove" data-bill-delete="${group.id}">ลบ</button></div>`).join('')}</div><form id="bill-group-form" data-id="${selected?.id||''}"><h3>${selected?'แก้ไข '+selected.id:'เพิ่มกองใหม่'}</h3><div class="form-grid"><label class="form-field"><span>ชื่อกอง</span><input name="name" required maxlength="100" value="${esc(selected?.name||'')}" placeholder="เช่น อาหารว่าง"></label><label class="form-field"><span>ยอดอ้างอิง (เว้นว่างได้)</span><input name="target" type="number" min="0" step="0.01" value="${selected?.target??''}" placeholder="ไม่กำหนด"></label><label class="form-field"><span>สีพื้น</span><input name="bg" type="color" value="${selected?.bg||'#E0F2FE'}"></label><label class="form-field"><span>สีขอบ</span><input name="border" type="color" value="${selected?.border||'#0284C7'}"></label></div><div class="dialog-actions"><button type="submit" class="btn primary">${selected?'บันทึกกอง':'เพิ่มกอง'}</button>${selected?'<button type="button" class="btn" data-bill-new>เพิ่มกองใหม่</button>':''}</div></form></div>`;
  document.body.append(dialog);dialog.showModal();
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.addEventListener('click',async event=>{
    if(event.target.closest('[data-bill-close]')){dialog.close();return;}
    const edit=event.target.closest('[data-bill-edit]');if(edit){dialog.close();openBillGroupManager(edit.dataset.billEdit);return;}
    if(event.target.closest('[data-bill-new]')){dialog.close();openBillGroupManager();return;}
    const remove=event.target.closest('[data-bill-delete]');if(!remove)return;
    const group=summary.groups.find(item=>item.id===remove.dataset.billDelete);if(!group)return;
    if(!confirm(`ลบกอง ${group.id} ${group.name}?\n${group.count} รายการ ยอดรวม ฿${money(group.total)} จะย้ายไป “ยังไม่จัดกอง” โดยไม่ลบรายการหรือเปลี่ยนยอดเงิน`))return;
    remove.disabled=true;
    try{await api('/api/bill-groups/manage',{method:'POST',body:JSON.stringify({action:'delete',id:group.id})});if(expenseFilters.billGroupId===group.id)delete expenseFilters.billGroupId;dialog.close();await refresh();toast('ลบกองแล้ว · รายการเดิมอยู่ใน “ยังไม่จัดกอง”');}
    catch(error){toast(error.message);remove.disabled=false;}
  });
  dialog.querySelector('form').addEventListener('submit',async event=>{
    event.preventDefault();const form=event.currentTarget,values=new FormData(form),button=form.querySelector('[type="submit"]');
    const name=String(values.get('name')||'').trim(),rawTarget=String(values.get('target')||'').trim();
    if(!name||rawTarget&&(!Number.isFinite(Number(rawTarget))||Number(rawTarget)<0)){toast('กรุณาตรวจชื่อและยอดอ้างอิง');return;}
    button.disabled=true;
    try{await api('/api/bill-groups/manage',{method:'POST',body:JSON.stringify({action:selected?'update':'create',id:selected?.id||null,name,bg:String(values.get('bg')).toUpperCase(),border:String(values.get('border')).toUpperCase(),target:rawTarget===''?null:Number(rawTarget)})});dialog.close();await refresh();toast(selected?'บันทึกกองแล้ว':'เพิ่มกองแล้ว');}
    catch(error){toast(error.message);button.disabled=false;}
  });
}
document.addEventListener('click',event=>{if(event.target.closest('[data-action="bill-groups-manage"]'))openBillGroupManager();});
function openExpense(id,expenseId=''){
  const row=data.budget.find(item=>item.id===id);if(!row){toast('ไม่พบรายการงบ');return;}
  modalContext={kind:'expense',id,version:row.version};
  const dialog=$('#editor');dialog.className='dialog expense-dialog';dialog.innerHTML=renderExpenseDialog(row,data.bookPhotos,icon,budgetBalances(data.budget,data.budgetTransfers||[]).get(id));
  if(row.category===WELFARE_CATEGORY){
    if(canSpend()&&row.status!=='ยกเลิก')dialog.querySelector('#expense-note')?.closest('.form-field')?.insertAdjacentHTML('afterend',`<div class="form-field full"><label for="expense-bill-group">กองบิล (ไม่บังคับ)</label><select id="expense-bill-group" name="billGroupId"><option value="">ยังไม่จัดกอง</option>${billGroupsFor(data).map(group=>`<option value="${group.id}">${group.id} ${esc(group.name)}</option>`).join('')}</select><small class="field-note">เลือกภายหลังได้ รายการที่ไม่เลือกจะแสดงใน “ยังไม่จัดกอง”</small></div>`);
    for(const entry of expenseEntries(row)){
      const container=[...dialog.querySelectorAll('.expense-entry')].find(el=>el.dataset.entryId===entry.id);if(!container)continue;
      const label=billGroupMapFor(data).get(entry.billGroupId);
      container.querySelector('strong')?.insertAdjacentHTML('afterend',`<small>กองบิล: ${label?`${label.id} ${esc(label.name)}`:'ยังไม่จัดกอง'}</small>`);
      const original=data.ownerExpenseBaseline?.find(item=>item.budget_id===row.id&&item.expense_id===entry.id);
      if(original)container.querySelector('strong')?.insertAdjacentHTML('afterend',`<small>เฉพาะบัญชีคุณ · ยอดเดิมก่อนเฉลี่ย ฿${money(original.original_amount)}</small>`);
      if(canSpend()&&!entry.voided&&row.status!=='ยกเลิก')container.insertAdjacentHTML('beforeend',`<div class="expense-bill-edit"><label>ย้ายเข้ากอง<select data-bill-entry="${esc(entry.id)}"><option value="">ยังไม่จัดกอง</option>${billGroupsFor(data).map(group=>`<option value="${group.id}" ${entry.billGroupId===group.id?'selected':''}>${group.id} ${esc(group.name)}</option>`).join('')}</select></label><button type="button" class="btn compact" data-action="expense-bill-save" data-id="${esc(entry.id)}">บันทึกกอง</button></div>`);
    }
  }
  const mayReview=!Cloud.active()||['owner','lead'].includes(Cloud.profile()?.role)||Cloud.profile()?.role==='secretary'&&secretaryCan('receipts');
  expenseEntriesByPaymentDate(row).forEach(entry=>{
    const container=[...dialog.querySelectorAll('.expense-entry')].find(el=>el.dataset.entryId===entry.id);if(!container)return;
    const review=(data.receiptReviews||[]).find(item=>item.budget_id===id&&item.expense_id===entry.id);
    const reviewer=data.members.find(item=>item.id===review?.reviewed_by)?.name||'ผู้ตรวจ';
    container.insertAdjacentHTML('beforeend',`<div class="receipt-review" data-expense-id="${esc(entry.id)}"><small>${review?`${review.status==='verified'?'ตรวจบิลแล้ว':'ขอข้อมูลเพิ่ม'} · ${esc(reviewer)} · ${date(String(review.reviewed_at||'').slice(0,10))}`:'ยังไม่ได้ตรวจบิล'}</small>${review?.note?`<p>${esc(review.note)}</p>`:''}${mayReview&&!entry.voided?`<input aria-label="หมายเหตุการตรวจบิล" maxlength="500" placeholder="หมายเหตุการตรวจบิล (ไม่บังคับ)"><button type="button" class="btn compact" data-action="receipt-review" data-status="verified" data-id="${esc(entry.id)}" ${entry.receiptIds?.length?'':'disabled'}>✓ ตรวจบิลแล้ว</button><button type="button" class="btn compact" data-action="receipt-review" data-status="needs_info" data-id="${esc(entry.id)}">ขอข้อมูลเพิ่ม</button>`:''}</div>`);
  });
  if(Cloud.profile()?.role==='secretary')dialog.querySelector('#dialog-title').textContent=`ตรวจบิล · ${row.title}`;
  if(!canSpend()||row.status==='ยกเลิก'){
    dialog.querySelector('#expense-form .form-grid')?.remove();dialog.querySelector('#save-record')?.remove();
    dialog.querySelectorAll('[data-action="expense-remove"]').forEach(button=>button.remove());
  }
  for(const entry of expenseEntries(row).filter(item=>item.voided)){
    const button=[...dialog.querySelectorAll('[data-action="expense-remove"]')].find(item=>item.dataset.id===entry.id);
    if(button){button.dataset.action='expense-restore';button.textContent='คืนรายการ';button.closest('.expense-entry')?.classList.add('voided');}
  }
  if(!dialog.open)dialog.showModal();
  if(expenseId){
    dialog.querySelector('#dialog-title').textContent=`รายละเอียดการจ่าย · ${row.title}`;
    dialog.querySelector('#expense-form .form-grid')?.remove();
    const saveButton=dialog.querySelector('#save-record');
    if(saveButton){saveButton.type='button';saveButton.removeAttribute('id');saveButton.dataset.action='expense-add-this';saveButton.dataset.id=id;saveButton.textContent='+ บันทึกจ่ายเพิ่มในงบนี้';}
    const entry=[...dialog.querySelectorAll('.expense-entry')].find(el=>el.dataset.entryId===expenseId);
    if(entry){entry.classList.add('expense-selected');entry.tabIndex=-1;requestAnimationFrame(()=>{entry.focus({preventScroll:true});entry.scrollIntoView({block:'center'});});}
  }
}
function chooseExpense(){
  const options=data.budget.filter(row=>row.status!=='ยกเลิก').map(row=>`<option value="${esc(row.id)}">${esc(row.title)} · ${esc(budgetCategory(row.category)||'ไม่ระบุหมวด')}</option>`).join('');
  const dialog=$('#editor');dialog.className='dialog';dialog.innerHTML=`<div class="dialog-head"><div><h2 id="dialog-title">เลือกงบที่จะบันทึกจ่าย</h2><p>เลือกแผนรายการหนึ่งก่อนเพิ่มยอดจ่ายและภาพบิล</p></div><button type="button" class="icon-button" data-action="close-dialog" aria-label="ปิด">${icon('close')}</button></div><form id="expense-pick-form"><div class="dialog-body"><label class="form-field">รายการงบ<select name="budgetId" required>${options}</select></label></div><div class="dialog-footer"><span></span><button class="btn primary" type="submit">ต่อไป · บันทึกจ่าย</button></div></form>`;if(!dialog.open)dialog.showModal();
}
function openBudgetTransfer(){
  if(!canPlanBudget())throw new Error('บัญชีนี้ถัวงบไม่ได้');
  const active=data.budget.filter(row=>row.status!=='ยกเลิก');
  const balances=budgetBalances(active,data.budgetTransfers||[]);
  const sources=active.filter(row=>(balances.get(row.id)?.available||0)>0).sort((a,b)=>balances.get(b.id).available-balances.get(a.id).available||a.title.localeCompare(b.title,'th'));
  if(!sources.length)throw new Error('ยังไม่มีรายการงบที่มียอดคงเหลือให้ถัว');
  const categories=[...new Set(active.map(row=>budgetCategory(row.category)).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'th'));
  const dialog=$('#editor');modalContext={kind:'budgetTransfer'};dialog.className='dialog budget-transfer-dialog';
  dialog.innerHTML=`<div class="dialog-head"><div><div class="eyebrow">BUDGET REALLOCATION</div><h2 id="dialog-title">ถัวงบคงเหลือ</h2><p>นำยอดเหลือจากหนึ่งหรือหลายรายการไปเพิ่มวงเงินของรายการปลายทาง โดยไม่แก้งบเดิมหรือบิล</p></div><button type="button" class="icon-button" data-action="close-dialog" aria-label="ปิด">${icon('close')}</button></div><form id="budget-transfer-form"><div class="dialog-body"><p id="form-error" class="form-error" role="alert"></p><label class="form-field">รายการที่จะซื้อ<select name="targetMode"><option value="existing">รายการที่มีอยู่แล้ว</option><option value="new">เพิ่มรายการใหม่ที่ไม่อยู่ในแผน</option></select></label><label class="form-field" id="budget-transfer-existing">เลือกรายการปลายทาง<select name="targetId">${active.map(row=>`<option value="${esc(row.id)}">${esc(row.title)} · ${esc(budgetCategory(row.category)||'ไม่ระบุหมวด')}</option>`).join('')}</select></label><div id="budget-transfer-new" class="form-grid" hidden><label class="form-field">ชื่อรายการใหม่<input name="newTitle" maxlength="300" placeholder="เช่น วัสดุเพิ่มเติม"></label><label class="form-field">หมวดงบ<select name="newCategory">${categories.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('')}</select></label></div><div><strong>ดึงยอดจากรายการที่เหลือ</strong><p class="budget-transfer-help">กรอกเฉพาะรายการที่ต้องการใช้ ยอดรวมจะเป็นวงเงินที่เพิ่มให้ปลายทาง · เรียงจากยอดคงเหลือมากไปน้อย</p><label class="form-field">ค้นหารายการต้นทาง<input type="search" name="sourceSearch" placeholder="ชื่อรายการหรือหมวดงบ" autocomplete="off"></label><div class="budget-transfer-sources">${sources.map(row=>`<label class="budget-transfer-source"><span><strong>${esc(row.title)}</strong><small>${esc(budgetCategory(row.category)||'ไม่ระบุหมวด')} · ถัวได้ ฿${money(balances.get(row.id).available)}</small></span><input type="number" name="sourceAmount" data-source-id="${esc(row.id)}" min="0" max="${balances.get(row.id).available}" step="0.01" placeholder="0.00" inputmode="decimal" aria-label="ยอดถัวจาก ${esc(row.title)}"></label>`).join('')}</div></div><p id="budget-transfer-total" class="budget-transfer-help">ยอดถัวรวม ฿0</p><label class="form-field">เหตุผลในการถัวงบ<textarea name="reason" minlength="5" maxlength="500" required placeholder="ระบุความจำเป็นและสิ่งที่จะซื้อ"></textarea></label><p class="budget-transfer-help">งบในเล่มโครงการไม่เปลี่ยนตามการถัวนี้ · การถัวงบไม่ใช่การยืนยันยอดเงินในธนาคาร</p></div><div class="dialog-footer"><span class="tag-note">บันทึกแล้วจะมีประวัติตรวจย้อนหลัง</span><div class="dialog-actions"><button type="button" class="btn" data-action="close-dialog">ยกเลิก</button><button class="btn primary" type="submit">ยืนยันถัวงบ</button></div></div></form>`;
  dialog.querySelector('#budget-transfer-existing').insertAdjacentHTML('beforebegin',
    '<label class="form-field" id="budget-transfer-target-search">ค้นหารายการปลายทาง<input type="search" name="targetSearch" placeholder="พิมพ์ชื่อรายการหรือหมวดงบ" autocomplete="off" aria-controls="budget-transfer-target"></label>');
  const targetSelect=dialog.querySelector('[name="targetId"]');
  targetSelect.id='budget-transfer-target';
  targetSelect.setAttribute('aria-describedby','budget-transfer-target-count');
  targetSelect.value='';
  dialog.querySelector('#budget-transfer-existing').insertAdjacentHTML('afterend',
    '<p class="budget-transfer-help" id="budget-transfer-target-count" role="status" aria-live="polite"></p>');
  updateBudgetTargetOptions(dialog.querySelector('#budget-transfer-form'));
  if(!dialog.open)dialog.showModal();
}
function updateBudgetTargetOptions(form){
  const select=form.elements.targetId;
  const previous=select.value;
  const matches=filterBudgetTargets(data.budget,form.elements.targetSearch.value);
  select.replaceChildren(new Option('เลือกรายการปลายทาง',''));
  for(const row of matches)select.add(new Option(`${row.title} · ${budgetCategory(row.category)||'ไม่ระบุหมวด'}`,row.id));
  select.value=matches.some(row=>row.id===previous)?previous:'';
  form.querySelector('#budget-transfer-target-count').textContent=matches.length?`พบ ${matches.length} รายการ · เลือกจากช่องด้านล่าง`:'ไม่พบรายการที่ตรงกัน · หากเป็นของใหม่ ให้เลือก “เพิ่มรายการใหม่ที่ไม่อยู่ในแผน”';
}
document.addEventListener('change',event=>{
  if(event.target.name!=='targetMode'||event.target.form?.id!=='budget-transfer-form')return;
  const isNew=event.target.value==='new',form=event.target.form;
  form.querySelector('#budget-transfer-new').hidden=!isNew;
  form.querySelector('#budget-transfer-existing').hidden=isNew;
  form.querySelector('#budget-transfer-target-search').hidden=isNew;
  form.querySelector('#budget-transfer-target-count').hidden=isNew;
});
document.addEventListener('input',event=>{
  if(event.target.name==='targetSearch'&&event.target.form?.id==='budget-transfer-form'){
    updateBudgetTargetOptions(event.target.form);
    return;
  }
  if(event.target.name==='sourceSearch'&&event.target.form?.id==='budget-transfer-form'){
    const query=event.target.value.trim().toLocaleLowerCase('th');
    event.target.form.querySelectorAll('.budget-transfer-source').forEach(label=>{label.hidden=!label.textContent.toLocaleLowerCase('th').includes(query);});
    return;
  }
  if(!event.target.matches('#budget-transfer-form [data-source-id]'))return;
  const form=event.target.form,total=[...form.querySelectorAll('[data-source-id]')].reduce((sum,input)=>sum+(Number(input.value)||0),0);
  form.querySelector('#budget-transfer-total').textContent=`ยอดถัวรวม ฿${money(total)}`;
});
async function saveBudgetTransfer(form){
  if(!canPlanBudget())throw new Error('บัญชีนี้ถัวงบไม่ได้');
  const values=new FormData(form),isNew=values.get('targetMode')==='new';
  const targetId=isNew?crypto.randomUUID():String(values.get('targetId')||'');
  const newItem=isNew?{title:String(values.get('newTitle')||'').trim(),category:String(values.get('newCategory')||'').trim()}:null;
  if(isNew&&(!newItem.title||!newItem.category))throw new Error('กรุณาระบุชื่อรายการใหม่และหมวดงบ');
  const sources=[...form.querySelectorAll('[data-source-id]')].filter(input=>String(input.value).trim()!=='').map(input=>({id:input.dataset.sourceId,amount:Number(input.value)}));
  const rows=isNew?[...data.budget,{id:targetId,title:newItem.title,category:newItem.category,planned:0,actual:null,status:'วางแผน'}]:data.budget;
  const transfer=validateBudgetTransfer(rows,data.budgetTransfers||[],targetId,sources,values.get('reason'));
  await api('/api/budget/allocate',{method:'POST',body:JSON.stringify({batchId:crypto.randomUUID(),...transfer,newItem})});
  $('#editor').close();modalContext=null;await refresh();toast(`ถัวงบ ฿${money(transfer.total)} แล้ว · เลือกรายการปลายทางเพื่อบันทึกจ่าย`);
}
async function uploadReceipt(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw new Error('ภาพบิลต้องเป็น JPEG, PNG หรือ WebP ไม่เกิน 8 MB');
  if(Cloud.active())return Cloud.uploadPhoto(file,encodeURIComponent(file.name),'receipt');
  const response=await fetch('/api/book/photos',{method:'POST',headers:{'Content-Type':file.type,'X-File-Name':encodeURIComponent(file.name)},body:file});
  const body=await response.json();if(!response.ok)throw new Error(body.error||'เก็บภาพบิลไม่สำเร็จ');return body.record;
}
async function saveExpense(form){
  if(!canSpend())throw new Error('บทบาทนี้บันทึกค่าใช้จ่ายไม่ได้');
  const row=data.budget.find(item=>item.id===modalContext?.id);if(!row||row.version!==modalContext.version)throw new Error('รายการงบเปลี่ยนไปแล้ว กรุณาเปิดใหม่');
  const values=new FormData(form),files=[...(form.elements.receipts.files||[])],amount=Number(values.get('amount'));
  if(!Number.isFinite(amount)||amount<=0)throw new Error('กรุณาใส่ยอดจ่ายมากกว่าศูนย์');
  if((data.budgetTransfers||[]).some(item=>[item.sourceBudgetId,item.targetBudgetId].includes(row.id))){
    const available=budgetBalances(data.budget,data.budgetTransfers).get(row.id)?.available||0;
    if(amount>available+0.00001)throw new Error('ยอดจ่ายเกินวงเงินหลังถัว กรุณาถัวงบเพิ่มหรือลดยอดก่อนบันทึก');
  }
  if(files.length>5)throw new Error('แนบภาพบิลได้ไม่เกิน 5 ภาพต่อครั้ง');
  for(const file of files)if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw new Error('ภาพบิลต้องเป็น JPEG, PNG หรือ WebP ไม่เกิน 8 MB');
  const receipts=[];for(const file of files)receipts.push(await uploadReceipt(file));
  const billGroupId=String(values.get('billGroupId')||'');
  if(row.category===WELFARE_CATEGORY&&billGroupId&&!billGroupMapFor(data).has(billGroupId))throw new Error('รหัสกองบิลไม่ถูกต้อง');
  const entry={id:crypto.randomUUID(),amount,date:String(values.get('date')),vendor:String(values.get('vendor')||'').trim(),reference:String(values.get('reference')||'').trim(),note:String(values.get('note')||'').trim(),receiptIds:receipts.map(item=>item.id),actor:Cloud.active()?Cloud.profile().id:'local',createdAt:new Date().toISOString(),...(row.category===WELFARE_CATEGORY&&billGroupId?{billGroupId}:{})};
  const patch=expenseUpdate(row,[...expenseEntries(row),entry]);
  await api(`/api/records/budget/${encodeURIComponent(row.id)}`,{method:'PATCH',body:JSON.stringify({version:row.version,...patch})});
  $('#editor').close();modalContext=null;await refresh();toast('บันทึกยอดจ่ายและภาพบิลแล้ว');
}
async function toggleExpense(id,voided){
  if(!canSpend())throw new Error('บทบาทนี้แก้ไขค่าใช้จ่ายไม่ได้');
  const row=data.budget.find(item=>item.id===modalContext?.id);if(!row)throw new Error('ไม่พบรายการงบ');
  const entries=expenseEntries(row).map(item=>item.id===id?{...item,voided}:item);
  if(!entries.some(item=>item.id===id))throw new Error('ไม่พบรายการจ่าย');
  const patch=expenseUpdate(row,entries);
  await api(`/api/records/budget/${encodeURIComponent(row.id)}`,{method:'PATCH',body:JSON.stringify({version:row.version,...patch})});
  $('#editor').close();modalContext=null;await refresh();openExpense(row.id);toast(voided?'พักรายการจ่ายแล้ว · คืนค่าได้':'คืนรายการจ่ายแล้ว');
}
async function saveExpenseBillGroup(id,button){
  if(!canSpend())throw new Error('บทบาทนี้จัดกองบิลไม่ได้');
  const row=data.budget.find(item=>item.id===modalContext?.id);if(!row||row.category!==WELFARE_CATEGORY)throw new Error('ไม่พบรายการงบหมวดนี้');
  if(row.version!==modalContext.version)throw new Error('รายการงบเปลี่ยนไปแล้ว กรุณาเปิดใหม่');
  const value=button.closest('.expense-bill-edit')?.querySelector('select')?.value||'';
  if(value&&!billGroupMapFor(data).has(value))throw new Error('รหัสกองบิลไม่ถูกต้อง');
  const entries=expenseEntries(row).map(entry=>entry.id===id?(value?{...entry,billGroupId:value}:(({billGroupId,...rest})=>rest)(entry)):entry);
  if(!entries.some(entry=>entry.id===id))throw new Error('ไม่พบรายการจ่าย');
  const patch=expenseUpdate(row,entries);
  await api(`/api/records/budget/${encodeURIComponent(row.id)}`,{method:'PATCH',body:JSON.stringify({version:row.version,...patch})});
  $('#editor').close();modalContext=null;await refresh();openExpense(row.id,id);toast('บันทึกกองบิลแล้ว · ยอดและรายละเอียดรายการเดิมไม่เปลี่ยน');
}
let receiptObjectUrl='';
async function showReceipt(id){
  const photo=data.bookPhotos.find(item=>item.id===id);if(!photo)throw new Error('ไม่พบภาพบิลในระบบ');
  let blob;if(Cloud.active())blob=await Cloud.photoBlob(photo);else{const response=await fetch(`/api/book/photos/${encodeURIComponent(id)}`);if(!response.ok)throw new Error('เปิดภาพบิลไม่ได้');blob=await response.blob();}
  if(receiptObjectUrl)URL.revokeObjectURL(receiptObjectUrl);receiptObjectUrl=URL.createObjectURL(blob);
  const dialog=$('#receipt-viewer');dialog.querySelector('img').src=receiptObjectUrl;dialog.querySelector('img').alt=photo.name||'ภาพบิล';dialog.showModal();
}
$('#receipt-viewer').querySelector('.receipt-close').addEventListener('click',()=>$('#receipt-viewer').close());
$('#receipt-viewer').addEventListener('close',()=>{if(receiptObjectUrl)URL.revokeObjectURL(receiptObjectUrl);receiptObjectUrl='';$('#receipt-viewer img').removeAttribute('src');});
document.addEventListener('click',async event=>{
  const item=event.target.closest('[data-alert-id]');if(item){const set=readAlerts();set.add(item.dataset.alertId);localStorage.setItem(alertReadKey(),JSON.stringify([...set]));return;}
  const button=event.target.closest('[data-action]');if(!button)return;
  try{
    if(button.dataset.action==='expense-bill-save'){await saveExpenseBillGroup(button.dataset.id,button);return;}
    if(button.dataset.action==='expense-new'){chooseExpense();return;}
    if(button.dataset.action==='budget-transfer-open'){openBudgetTransfer();return;}
    if(button.dataset.action==='receipt-review'){
      const block=button.closest('.receipt-review'),note=block?.querySelector('input')?.value||'';
      button.disabled=true;await Cloud.reviewReceipt(modalContext.id,button.dataset.id,button.dataset.status,note);
      const budgetId=modalContext.id;await refresh();openExpense(budgetId);toast('บันทึกผลตรวจบิลแล้ว');return;
    }
    if(button.dataset.action==='expense-open'){openExpense(button.dataset.id,button.dataset.expenseId);return;}
    if(button.dataset.action==='expense-add-this'){openExpense(button.dataset.id);return;}
    if(button.dataset.action==='expense-remove'||button.dataset.action==='expense-restore'){button.disabled=true;await toggleExpense(button.dataset.id,button.dataset.action==='expense-remove');return;}
    if(button.dataset.action==='receipt-view'){await showReceipt(button.dataset.id);return;}
    if(button.dataset.action==='alerts-read'){localStorage.setItem(alertReadKey(),JSON.stringify(personalAlerts(data,Cloud.active()?Cloud.profile():null,todayISO()).map(item=>item.id)));render();return;}
  }catch(error){toast(error.message);button.disabled=false;}
});
document.addEventListener('submit',async event=>{
  const form=event.target;
  if(form.id==='expense-pick-form'){event.preventDefault();openExpense(new FormData(form).get('budgetId'));return;}
  if(form.id==='expense-form'){event.preventDefault();const button=form.querySelector('[type="submit"]');button.disabled=true;try{await saveExpense(form);}catch(error){form.querySelector('#form-error').textContent=error.message;button.disabled=false;}return;}
  if(form.id==='budget-transfer-form'){event.preventDefault();const button=form.querySelector('[type="submit"]');button.disabled=true;try{await saveBudgetTransfer(form);}catch(error){form.querySelector('#form-error').textContent=error.message;button.disabled=false;}return;}
  if(form.id==='profile-form'){event.preventDefault();const button=form.querySelector('[type="submit"]'),name=String(new FormData(form).get('full_name')||'').trim();button.disabled=true;try{if(Cloud.active())await Cloud.updateProfile(name);else localStorage.setItem(localProfileKey,name);render();toast('บันทึกโปรไฟล์แล้ว');}catch(error){form.querySelector('#profile-error').textContent=error.message;button.disabled=false;}return;}
});
function openScheduleEditor(eventId='',day=calendarWeekStart){
  if(Cloud.active()&&!['owner','lead'].includes(Cloud.profile()?.role)){toast('เฉพาะเจ้าของโครงการหรือผู้รับผิดชอบโครงการแก้กำหนดการในเล่มได้');return;}
  const draft=getProposalDraft(data),payload=proposalPayload(draft);if(!draft){toast('ยังไม่มีเล่มโครงการ');return;}
  const [dayIndex,rowIndex]=eventId?eventId.split('-').map(Number):[-1,-1];
  const record=payload.schedule?.[dayIndex]?.rows?.[rowIndex]||{};
  const currentDay=payload.schedule?.[dayIndex]?.title||day;
  const dialog=$('#editor');modalContext=null;dialog.className='dialog';dialog.innerHTML=`<form id="schedule-form" data-event="${esc(eventId)}"><div class="dialog-head"><div><div class="eyebrow">LIVE SCHEDULE</div><h2 id="dialog-title">${eventId?'แก้กิจกรรม':'เพิ่มกิจกรรม'}</h2><p>บันทึกตรงนี้แล้วปฏิทินและเล่มโครงการจะใช้กำหนดการเดียวกัน</p></div><button type="button" class="icon-button" data-action="close-dialog" aria-label="ปิด">${icon('close')}</button></div><div class="dialog-body"><div id="form-error" class="form-error" role="alert"></div><div class="form-grid">${field('scheduleDate','วันที่',/^\d{4}-\d{2}-\d{2}$/.test(currentDay)?currentDay:day,'date',false,'required')}${field('scheduleTime','ช่วงเวลา',record.time||'','text',false,'placeholder="เช่น 09:00–10:30"')}${departmentField(record.department||'')}${field('scheduleActivity','กิจกรรม',record.activity||'','textarea',true,'required maxlength="2000"')}</div><p class="field-note">หากเปลี่ยนวัน ระบบจะย้ายกิจกรรมไปวันใหม่ โดยไม่เปลี่ยนงานหรือ AAR ที่บันทึกไว้แล้ว</p></div><div class="dialog-footer"><span>${eventId?'กิจกรรมในเล่มรุ่น '+draft.version:'เพิ่มในเล่มและปฏิทิน'}</span><div class="dialog-actions">${eventId?'<button type="button" class="btn secondary" data-action="schedule-remove">ลบกิจกรรม</button>':''}<button type="button" class="btn" data-action="close-dialog">ยกเลิก</button><button type="submit" class="btn primary">บันทึกกำหนดการ</button></div></div></form>`;if(!dialog.open)dialog.showModal();
}
async function commitSchedule(form,remove=false){
  const draft=getProposalDraft(data),payload=proposalPayload(draft),eventId=form.dataset.event,values=new FormData(form),dateValue=String(values.get('scheduleDate')||''),title=String(values.get('scheduleActivity')||'').trim();
  if(!remove&&(!/^\d{4}-\d{2}-\d{2}$/.test(dateValue)||!title))throw new Error('กรุณาระบุวันที่และชื่อกิจกรรม');
  if(eventId){const [dayIndex,rowIndex]=eventId.split('-').map(Number);if(!payload.schedule?.[dayIndex]?.rows?.[rowIndex])throw new Error('ไม่พบกิจกรรมเดิม โปรดโหลดหน้าใหม่');payload.schedule[dayIndex].rows.splice(rowIndex,1);}
  if(!remove){let day=payload.schedule.find(item=>item.title===dateValue);if(!day){day={title:dateValue,rows:[]};payload.schedule.push(day);payload.schedule.sort((a,b)=>String(a.title).localeCompare(String(b.title)));}day.rows.push({time:String(values.get('scheduleTime')||''),activity:title,department:String(values.get('department')||'')});}
  bookVersion=draft.version;if(!await saveBook(payload))return false;$('#editor').close();await refresh();toast(remove?'ลบกิจกรรมจากกำหนดการแล้ว':'บันทึกกำหนดการแล้ว');return true;
}
document.addEventListener('click',event=>{const button=event.target.closest('[data-action="calendar-schedule"],[data-action="calendar-add-event"]');if(!button)return;event.preventDefault();event.stopImmediatePropagation();openScheduleEditor(button.dataset.event||'',button.dataset.date||calendarWeekStart);},true);
document.addEventListener('click',event=>{const button=event.target.closest('[data-action="calendar-reset"]');if(!button)return;event.preventDefault();event.stopImmediatePropagation();calendarWeekStart=proposalPayload(getProposalDraft(data))._rsa.campStart||firstScheduleDate;calendarView='week';render();},true);
document.addEventListener('click',async event=>{const button=event.target.closest('[data-action]');if(!button)return;const action=button.dataset.action;if(action==='plan-view'){planView=button.dataset.value;if(planView==='map')planMapMode='flow';resetMindmapViewport();render();}if(action==='plan-department'){planDepartment=button.dataset.id;planView='overview';render();}if(action==='plan-map-department'){planDepartment=button.dataset.id;planView='map';planMapMode='flow';planMapAllCanvas=false;resetMindmapViewport();render();}if(action==='plan-map-back'){planDepartment='';planMapMode='flow';planMapAllCanvas=false;resetMindmapViewport();render();}if(action==='plan-map-mode'){planMapMode=button.dataset.value;planMapAllCanvas=false;resetMindmapViewport();render();}if(action==='plan-map-all-canvas'){planMapAllCanvas=!planMapAllCanvas;resetMindmapViewport();render();}if(action==='plan-aar'){const task=data.tasks.find(item=>item.id===button.dataset.id);if(task){aarSeed={date:task.start||task.due||todayISO(),title:'AAR · '+task.title,type:'daily',department:task.department,relatedTaskId:task.id};openEditor('notes');}}if(action==='weather-retry'){weatherState={status:'idle'};refreshWeather();}if(action==='schedule-remove'){button.disabled=true;try{await commitSchedule(button.closest('form'),true);}catch(error){$('#form-error').textContent=error.message;button.disabled=false;}}});
document.addEventListener('change',event=>{if(event.target.id==='plan-department'){planDepartment=event.target.value;resetMindmapViewport();render();}if(event.target.id==='plan-map-filter'){planMapFilter=event.target.value;resetMindmapViewport();render();}});
document.addEventListener('submit',event=>{if(event.target.id!=='plan-map-search-form')return;event.preventDefault();planMapQuery=event.target.querySelector('#plan-map-query')?.value||'';resetMindmapViewport();render();});
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-action="plan-stage"],[data-action="plan-template"]');
  if(!button)return;
  if(button.dataset.action==='plan-stage'){
    planStage=button.dataset.value;
    planView='overview';
    render();
    return;
  }
  const template=WORKPLAN_TEMPLATES.find(item=>item.key===button.dataset.key);
  if(!template)return;
  const existing=findRoadmapTask(template,data.tasks.filter(item=>!item.archived));
  if(existing){openEditor('tasks',existing.id);return;}
  openEditor('tasks');
  const form=$('#record-form');
  if(!form)return;
  const set=(name,value)=>{const input=form.elements.namedItem(name);if(input)input.value=value;};
  set('title',template.title);
  set('phase',WORKPLAN_STAGES.find(item=>item.id===template.stage)?.label||'ก่อนค่าย');
  set('due',template.due||'');
  set('description',`วิธีดำเนินการ: ${template.method}\n\nสิ่งที่ต้องส่งมอบ: ${template.deliverable}`);
  set('planA',template.method);
  set('roadmapKey',template.key);
  const department=data.departments.find(item=>!item.archived&&item.name===template.department);
  if(department)set('department',department.id);
  const weather=form.elements.namedItem('weatherSensitive');
  if(weather)weather.checked=Boolean(template.weatherSensitive);
});
document.addEventListener('input',event=>{if(event.target.matches('.proposal-studio textarea'))growBookTextarea(event.target);});
document.addEventListener('click',async event=>{const button=event.target.closest('[data-action="proposal-move-row"]');if(!button)return;event.preventDefault();event.stopImmediatePropagation();if(isAdvisor())return;button.disabled=true;try{const payload=collectProposal($('#proposal-form'),bookLocal);if(await saveBook(moveProposalRow(payload,button.dataset.path,Number(button.dataset.index),Number(button.dataset.direction)))){render();toast('ย้ายตำแหน่งแล้ว');}}catch(error){toast(error.message);button.disabled=false;}},true);
document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-action="proposal-reorder-open"],[data-action="proposal-reorder-cancel"],[data-action="proposal-reorder-save"]');
  if(!button)return;
  event.preventDefault();event.stopImmediatePropagation();if(isAdvisor())return;
  const action=button.dataset.action,dialog=action==='proposal-reorder-open'?document.querySelector(`[data-book-reorder-dialog="${button.dataset.activity}"]`):button.closest('.book-reorder-dialog');
  if(!dialog)return;
  if(action==='proposal-reorder-open'){
    const list=dialog.querySelector('[data-book-reorder-list]');
    for(const item of [...list.children].sort((a,b)=>Number(a.dataset.sourceIndex)-Number(b.dataset.sourceIndex)))list.append(item);
    dialog.showModal();dialog.querySelector('.book-reorder-handle')?.focus();return;
  }
  if(action==='proposal-reorder-cancel'){dialog.close();return;}
  button.disabled=true;
  try{
    const activity=Number(button.dataset.activity),order=[...dialog.querySelectorAll('.book-reorder-item')].map(item=>Number(item.dataset.sourceIndex));
    if(order.every((source,index)=>source===index)){dialog.close();return;}
    const payload=collectProposal($('#proposal-form'),bookLocal),next=reorderProposalRows(payload,`activityDetails.${activity}.imageRows`,order);
    if(await saveBook(next)){dialog.close();render();toast('บันทึกลำดับรูปและตารางแล้ว');}
  }catch(error){toast(error.message);}finally{button.disabled=false;}
},true);
let bookReorderDrag=null;
document.addEventListener('pointerdown',event=>{
  const handle=event.target.closest('.book-reorder-handle');if(!handle||!handle.closest('.book-reorder-dialog')?.open)return;
  event.preventDefault();const item=handle.closest('.book-reorder-item');
  const dialog=handle.closest('.book-reorder-dialog');
  bookReorderDrag={item,list:item.parentElement,pointerId:event.pointerId,dialog};
  dialog.setPointerCapture(event.pointerId);item.classList.add('is-dragging');
});
document.addEventListener('pointermove',event=>{
  const drag=bookReorderDrag;if(!drag||event.pointerId!==drag.pointerId)return;
  event.preventDefault();const {list,item}=drag,rect=list.getBoundingClientRect();
  if(event.clientY<rect.top+35)list.scrollTop-=18;
  else if(event.clientY>rect.bottom-35)list.scrollTop+=18;
  const target=document.elementFromPoint(event.clientX,event.clientY)?.closest('.book-reorder-item');
  if(target&&target!==item&&target.parentElement===list){
    const before=event.clientY<target.getBoundingClientRect().top+target.getBoundingClientRect().height/2;
    list.insertBefore(item,before?target:target.nextSibling);
  }
});
for(const eventName of ['pointerup','pointercancel'])document.addEventListener(eventName,event=>{
  const drag=bookReorderDrag;if(!drag||event.pointerId!==drag.pointerId)return;
  drag.item.classList.remove('is-dragging');if(drag.dialog.hasPointerCapture(event.pointerId))drag.dialog.releasePointerCapture(event.pointerId);
  bookReorderDrag=null;
});
document.addEventListener('keydown',event=>{
  const handle=event.target.closest('.book-reorder-handle');if(!handle||!['ArrowUp','ArrowDown'].includes(event.key))return;
  event.preventDefault();const item=handle.closest('.book-reorder-item'),other=event.key==='ArrowUp'?item.previousElementSibling:item.nextElementSibling;
  if(!other)return;
  if(event.key==='ArrowUp')item.parentElement.insertBefore(item,other);
  else item.parentElement.insertBefore(item,other.nextSibling);
  handle.focus();
});
document.addEventListener('click',async event=>{const button=event.target.closest('[data-action="summary-move-row"]');if(!button)return;event.preventDefault();event.stopImmediatePropagation();if(isAdvisor())return;button.disabled=true;try{const payload=collectSummary($('#summary-form'),summaryLocal);if(await saveSummary(moveSummaryRow(payload,button.dataset.path,Number(button.dataset.index),Number(button.dataset.direction)))){render();toast('ย้ายตำแหน่งแล้ว');}}catch(error){toast(error.message);button.disabled=false;}},true);
document.addEventListener('submit',async event=>{if(event.target.id!=='schedule-form')return;event.preventDefault();event.stopImmediatePropagation();const form=event.target,button=form.querySelector('[type="submit"]');button.disabled=true;try{if(!await commitSchedule(form))button.disabled=false;}catch(error){form.querySelector('#form-error').textContent=error.message;button.disabled=false;}},true);
let bookBudgetSummaryTimer;
for(const eventName of ['input','change'])document.addEventListener(eventName,event=>{
  const budget=event.target.closest('[data-book-budget]');
  if(budget){
    const form=$('#proposal-form');
    clearTimeout(bookBudgetSummaryTimer);
    if(eventName==='input'){
      const row=event.target.closest('tr');
      const total=row?.querySelector('[data-book-auto-total]');
      if(total)syncBudgetTotalInput(total,row.querySelector('[data-book-field$=".qty"]'),row.querySelector('[data-book-field$=".unitPrice"]'),event.target);
      const changedControl=event.target;
      bookBudgetSummaryTimer=setTimeout(()=>{if(form?.isConnected)updateProposalBudgetSummary(form,bookLocal,changedControl);},160);
    }else updateProposalBudgetSummary(form,bookLocal,event.target);
  }
  if(event.target.closest('#record-form')&&modalContext?.kind==='budget'&&['quantity','unitPrice','planned'].includes(event.target.name))
    syncBudgetTotalInput($('#f-planned'),$('#f-quantity'),$('#f-unitPrice'),event.target);
},true);
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-action="budget-new-category"]');if(!button)return;
  const input=button.closest('#record-form')?.querySelector('#f-category');if(!input)return;
  input.value='';input.focus();
});
document.addEventListener('click',event=>{
  if(!event.target.closest('[data-action="budget-add-category"]')||!canPlanBudget())return;
  openEditor('budget');
  const title=$('#dialog-title');if(title)title.textContent='เพิ่มหมวดงบและรายการแรก';
  const input=$('#f-category');if(input){input.value='';input.focus();}
});
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-action="task-bucket"],[data-action="task-sort"]');if(!button)return;
  if(button.dataset.action==='task-bucket'){tasksBucket=button.dataset.value;statusFilter='';if(tasksBucket!=='pending')taskFocus='';}else taskSort=button.dataset.value;
  taskPage=0;flowPage=0;render();
});
document.addEventListener('change',event=>{if(event.target.id==='task-sort'){taskSort=event.target.value;taskPage=0;flowPage=0;render();}});
start();
