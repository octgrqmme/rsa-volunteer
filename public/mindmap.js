const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='rsa46-mindmap-positions-v1';
const NODE_W=244,NODE_H=164,COL=348,ROW=196;
let viewport={x:28,y:28,zoom:.85};
let activeScope='';
const positionKey=scope=>scope&&scope!=='all'?`${KEY}:${scope}`:KEY;
export function resetMindmapViewport(){viewport={x:28,y:28,zoom:.85};activeScope='';}

export function readMindmapPositions(storage=globalThis.localStorage,scope='all'){
  try{
    const value=JSON.parse(storage?.getItem(positionKey(scope))||'{}');
    if(!value||typeof value!=='object'||Array.isArray(value))return {};
    return Object.fromEntries(Object.entries(value).filter(([id,pos])=>id&&Number.isFinite(pos?.x)&&Number.isFinite(pos?.y)&&pos.x>=0&&pos.y>=0&&pos.x<50000&&pos.y<50000));
  }catch{return {};}
}
export function saveMindmapPosition(id,x,y,storage=globalThis.localStorage,scope='all'){
  if(!id||!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0)return;
  const positions=readMindmapPositions(storage,scope);
  positions[id]={x:Math.round(x),y:Math.round(y)};
  try{storage?.setItem(positionKey(scope),JSON.stringify(positions));}catch{}
}
export function clearMindmapPositions(storage=globalThis.localStorage,scope='all'){try{storage?.removeItem(positionKey(scope));}catch{}}

export function extraTaskDependencies(task){
  let extra=[];
  try{const parsed=JSON.parse(task?.extraDependenciesJson||'[]');if(Array.isArray(parsed))extra=parsed.filter(id=>typeof id==='string');}catch{}
  return [...new Set(extra.filter(Boolean))];
}
export function taskDependencies(task){return [...new Set([task?.dependency,...extraTaskDependencies(task)].filter(Boolean))];}

export function wouldCreateDependencyCycle(tasks,sourceId,targetId){
  if(sourceId===targetId)return true;
  const byId=new Map(tasks.map(task=>[task.id,task]));
  const seen=new Set(),queue=[sourceId];
  while(queue.length){const cursor=queue.pop();if(!cursor||seen.has(cursor))continue;
    if(cursor===targetId)return true;
    seen.add(cursor);queue.push(...taskDependencies(byId.get(cursor)));
  }
  return false;
}

/** Linked components run left to right; unlinked tasks cluster by department below. */
export function layoutMindmap(tasks,custom={}){
  const byId=new Map(tasks.map(task=>[task.id,task]));
  const edges=tasks.flatMap(task=>taskDependencies(task).filter(id=>byId.has(id)).map(id=>({from:id,to:task.id})));
  const neighbors=new Map(tasks.map(task=>[task.id,[]]));
  for(const edge of edges){neighbors.get(edge.from).push(edge.to);neighbors.get(edge.to).push(edge.from);}
  const linked=new Set(edges.flatMap(edge=>[edge.from,edge.to]));
  const positions={},visited=new Set();let y=40;
  for(const task of tasks){
    if(!linked.has(task.id)||visited.has(task.id))continue;
    const ids=[],queue=[task.id];
    while(queue.length){const id=queue.pop();if(visited.has(id))continue;visited.add(id);ids.push(id);queue.push(...neighbors.get(id).filter(next=>!visited.has(next)));}
    const inGroup=new Set(ids),depthMemo=new Map(),visiting=new Set();
    const depth=id=>{
      if(depthMemo.has(id))return depthMemo.get(id);
      if(visiting.has(id))return 0;
      visiting.add(id);
      const parents=taskDependencies(byId.get(id)).filter(parent=>inGroup.has(parent));
      const value=parents.length?Math.max(...parents.map(parent=>depth(parent)))+1:0;
      visiting.delete(id);depthMemo.set(id,value);return value;
    };
    const slots=new Map();let rows=0;
    ids.sort((a,b)=>depth(a)-depth(b)||(byId.get(a)?.due||'9999').localeCompare(byId.get(b)?.due||'9999'));
    for(const id of ids){const level=depth(id),slot=slots.get(level)||0;slots.set(level,slot+1);rows=Math.max(rows,slot+1);positions[id]={x:40+level*COL,y:y+slot*ROW};}
    y+=rows*ROW+78;
  }
  const groups=new Map();
  for(const task of tasks){if(linked.has(task.id))continue;const key=task.department||'zz-other';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(task);}
  let column=0,rowTop=y,rowBottom=y;
  for(const [,items] of [...groups].sort(([a],[b])=>a.localeCompare(b))){
    if(column===4){column=0;rowTop=rowBottom+78;rowBottom=rowTop;}
    items.sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||a.title.localeCompare(b.title));
    items.forEach((task,index)=>{positions[task.id]={x:40+column*COL,y:rowTop+index*ROW};});
    rowBottom=Math.max(rowBottom,rowTop+items.length*ROW);column++;
  }
  for(const task of tasks)if(custom[task.id])positions[task.id]=custom[task.id];
  const width=Math.max(930,...Object.values(positions).map(pos=>pos.x+NODE_W+70));
  const height=Math.max(570,...Object.values(positions).map(pos=>pos.y+NODE_H+70));
  return {positions,edges,width,height};
}

function edgePath(a,b){
  const x1=a.x+NODE_W,y1=a.y+NODE_H/2,x2=b.x,y2=b.y+NODE_H/2,bend=Math.max(48,Math.abs(x2-x1)*.45);
  return `M ${x1} ${y1} C ${x1+bend} ${y1}, ${x2-bend} ${y2}, ${x2} ${y2}`;
}

import {priorityBadge} from './task-workload.js';
export function renderMindmap(tasks,{deptName,date,statusPill,canEdit=true,scope='all',title='ผังความคิด · งานของทีม',allTasks=tasks,positions=readMindmapPositions(globalThis.localStorage,scope)}={}){
  const graph=layoutMindmap(tasks,positions);
  const visibleIds=new Set(tasks.map(task=>task.id));
  const allById=new Map(allTasks.map(task=>[task.id,task]));
  const edges=graph.edges.map(edge=>`<g class="mindmap-edge" data-from="${esc(edge.from)}" data-to="${esc(edge.to)}"><path d="${edgePath(graph.positions[edge.from],graph.positions[edge.to])}" marker-end="url(#mindmap-arrow)"></path>${canEdit?`<path class="mindmap-edge-hit" d="${edgePath(graph.positions[edge.from],graph.positions[edge.to])}" data-action="mindmap-unlink" data-parent="${esc(edge.from)}" data-child="${esc(edge.to)}" tabindex="0" role="button" aria-label="ลบเส้นงานที่ต้องทำก่อน"></path>`:''}</g>`).join('');
  const nodes=tasks.map(task=>{const pos=graph.positions[task.id],outside=taskDependencies(task).filter(id=>!visibleIds.has(id)&&allById.has(id));return `<article class="mindmap-card ${task.status==='done'?'is-done':''}" data-map-node="${esc(task.id)}" data-map-dependency="${esc(task.dependency||'')}" style="left:${pos.x}px;top:${pos.y}px"><div class="mindmap-card-head" data-map-drag="${esc(task.id)}"><span>${statusPill(task.status)}</span>${priorityBadge(task)}</div><button type="button" class="mindmap-title" data-action="edit" data-kind="tasks" data-id="${esc(task.id)}">${esc(task.title)}</button><div class="mindmap-card-meta"><span>${esc(deptName(task.department))}</span><span>${date(task.due)}</span></div>${outside.length?`<span class="mindmap-external" title="${esc(outside.map(id=>allById.get(id)?.title).join(' · '))}">↗ งานก่อนหน้าต่างมุมมอง ${outside.length}</span>`:''}${canEdit?`<button type="button" class="mindmap-handle target" data-map-target="${esc(task.id)}" aria-label="เชื่อมเป็นงานก่อนหน้าของ ${esc(task.title)}" title="วางเส้นจากงานก่อนหน้าที่นี่"></button><button type="button" class="mindmap-handle source" data-map-source="${esc(task.id)}" aria-label="ลากเชื่อมจาก ${esc(task.title)} ไปงานที่ทำต่อ" title="ลากไปจุดชมพูของงานที่ทำต่อ"></button>`:''}</article>`;}).join('');
  const miniScale=Math.min(164/graph.width,106/graph.height);
  const miniNodes=tasks.map(task=>{const pos=graph.positions[task.id];return `<rect data-mini-node="${esc(task.id)}" x="${Math.round(pos.x*miniScale)}" y="${Math.round(pos.y*miniScale)}" width="${Math.max(2,Math.round(NODE_W*miniScale))}" height="${Math.max(2,Math.round(NODE_H*miniScale))}" rx="2"></rect>`;}).join('');
  return `<section class="mindmap-shell" id="mindmap-shell" data-map-scope="${esc(scope)}"><div class="mindmap-toolbar"><div><strong>${esc(title)}</strong><p>ลากพื้นว่างเพื่อเลื่อน · เลื่อนล้อเมาส์/ใช้ปุ่มเพื่อซูม · ลากหัวการ์ดเพื่อย้าย${canEdit?' · ลากจุดเขียวไปจุดชมพูเพื่อเชื่อมงาน':''}</p><small>เส้นคือ “งานที่ต้องเสร็จก่อน” ของ Task จริง · ตำแหน่งการ์ดจำบนอุปกรณ์นี้แยกตามมุมมอง</small></div><div class="mindmap-toolbar-actions"><button type="button" class="btn compact" data-map-control="arrange">จัดระเบียบมุมมองนี้</button><button type="button" class="btn compact" data-map-control="fit">เห็นทั้งหมด</button></div></div><div class="mindmap-viewport" tabindex="0" aria-label="ผังงานแบบเลื่อนและซูม"><div class="mindmap-world" style="width:${graph.width}px;height:${graph.height}px"><svg class="mindmap-lines" width="${graph.width}" height="${graph.height}" aria-hidden="false"><defs><marker id="mindmap-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z"></path></marker></defs>${edges}<path class="mindmap-preview-link" hidden></path></svg>${nodes}</div><div class="mindmap-controls"><button type="button" data-map-control="in" aria-label="ซูมเข้า">+</button><button type="button" data-map-control="out" aria-label="ซูมออก">−</button><button type="button" data-map-control="fit" aria-label="เห็นทั้งหมด">⊡</button></div><button type="button" class="mindmap-minimap" data-map-control="minimap" data-mini-scale="${miniScale}" aria-label="ใช้แผนผังย่อเลื่อนมุมมอง"><svg width="164" height="106" viewBox="0 0 164 106">${miniNodes}</svg></button></div>${tasks.length?'':'<p class="empty-state">ยังไม่มีงานในฝ่ายนี้</p>'}</section>`;
}

export function mountMindmap({onLink,onUnlink,onArrange}={}){
  const shell=document.querySelector('#mindmap-shell');if(!shell)return;
  const scope=shell.dataset.mapScope||'all';
  if(scope!==activeScope){viewport={x:28,y:28,zoom:.85};activeScope=scope;}
  const frame=shell.querySelector('.mindmap-viewport'),world=shell.querySelector('.mindmap-world'),preview=shell.querySelector('.mindmap-preview-link');
  const linkHint=document.createElement('span');linkHint.className='mindmap-link-hint';linkHint.setAttribute('role','status');shell.querySelector('.mindmap-toolbar>div')?.append(linkHint);
  const cards=[...shell.querySelectorAll('[data-map-node]')];
  const apply=()=>{world.style.transform=`translate(${viewport.x}px,${viewport.y}px) scale(${viewport.zoom})`;};
  const pos=card=>({x:parseFloat(card.style.left),y:parseFloat(card.style.top)});
  const redraw=()=>shell.querySelectorAll('.mindmap-edge').forEach(edge=>{const target=cards.find(card=>card.dataset.mapNode===edge.dataset.to),source=cards.find(card=>card.dataset.mapNode===edge.dataset.from);if(!target||!source)return;const path=edgePath(pos(source),pos(target));edge.querySelectorAll('path').forEach(line=>line.setAttribute('d',path));});
  const toWorld=(x,y)=>{const box=frame.getBoundingClientRect();return {x:(x-box.left-viewport.x)/viewport.zoom,y:(y-box.top-viewport.y)/viewport.zoom};};
  const zoomAt=(next,x,y)=>{next=Math.max(.08,Math.min(1.8,next));const box=frame.getBoundingClientRect(),localX=x-box.left,localY=y-box.top,wx=(localX-viewport.x)/viewport.zoom,wy=(localY-viewport.y)/viewport.zoom;viewport.zoom=next;viewport.x=localX-wx*next;viewport.y=localY-wy*next;apply();};
  const fit=()=>{const width=parseFloat(world.style.width),height=parseFloat(world.style.height);viewport.zoom=Math.max(.08,Math.min(1,(frame.clientWidth-40)/width,(frame.clientHeight-40)/height));viewport.x=20;viewport.y=20;apply();};
  const focusStart=()=>{viewport={x:28,y:28,zoom:.85};apply();};
  apply();let gesture=null,pendingSource='';
  const selectSource=id=>{pendingSource=id;cards.forEach(card=>card.classList.toggle('is-linking',card.dataset.mapNode===id));const hint=shell.querySelector('.mindmap-link-hint');if(hint)hint.textContent=id?'เลือกจุดชมพูของงานที่ทำต่อ หรือกด Esc เพื่อยกเลิก':'';};
  frame.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    const source=event.target.closest('[data-map-source]');
    const drag=event.target.closest('[data-map-drag]');
    if(source){event.preventDefault();event.stopPropagation();gesture={type:'link',source:source.dataset.mapSource};preview.hidden=false;frame.setPointerCapture(event.pointerId);return;}
    if(drag){event.preventDefault();gesture={type:'node',id:drag.dataset.mapDrag,card:drag.closest('[data-map-node]'),startX:event.clientX,startY:event.clientY,...pos(drag.closest('[data-map-node]'))};frame.setPointerCapture(event.pointerId);return;}
    if(event.target.closest('button,a,[data-action]'))return;
    gesture={type:'pan',startX:event.clientX,startY:event.clientY,x:viewport.x,y:viewport.y};frame.setPointerCapture(event.pointerId);
  });
  frame.addEventListener('pointermove',event=>{
    if(!gesture)return;
    if(gesture.type==='pan'){viewport.x=gesture.x+event.clientX-gesture.startX;viewport.y=gesture.y+event.clientY-gesture.startY;apply();}
    if(gesture.type==='node'){const x=Math.max(0,gesture.x+(event.clientX-gesture.startX)/viewport.zoom),y=Math.max(0,gesture.y+(event.clientY-gesture.startY)/viewport.zoom);gesture.card.style.left=`${x}px`;gesture.card.style.top=`${y}px`;redraw();}
    if(gesture.type==='link'){const source=cards.find(card=>card.dataset.mapNode===gesture.source);if(!source)return;const a=pos(source),b=toWorld(event.clientX,event.clientY),bend=Math.max(48,Math.abs(b.x-a.x-NODE_W)*.45);preview.setAttribute('d',`M ${a.x+NODE_W} ${a.y+NODE_H/2} C ${a.x+NODE_W+bend} ${a.y+NODE_H/2}, ${b.x-bend} ${b.y}, ${b.x} ${b.y}`);}
  });
  const end=event=>{
    if(!gesture)return;
    if(gesture.type==='node'){const p=pos(gesture.card);saveMindmapPosition(gesture.id,p.x,p.y,globalThis.localStorage,scope);const marker=[...shell.querySelectorAll('[data-mini-node]')].find(node=>node.dataset.miniNode===gesture.id);if(marker){const scale=Number(shell.querySelector('.mindmap-minimap')?.dataset.miniScale)||1;marker.setAttribute('x',p.x*scale);marker.setAttribute('y',p.y*scale);}}
    if(gesture.type==='link'){preview.hidden=true;const target=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-map-target]');if(target&&target.dataset.mapTarget!==gesture.source){onLink?.(gesture.source,target.dataset.mapTarget);selectSource('');}else selectSource(gesture.source);}
    gesture=null;if(frame.hasPointerCapture(event.pointerId))frame.releasePointerCapture(event.pointerId);
  };
  frame.addEventListener('pointerup',end);frame.addEventListener('pointercancel',end);
  frame.addEventListener('wheel',event=>{event.preventDefault();zoomAt(viewport.zoom*(event.deltaY<0?1.1:.9),event.clientX,event.clientY);},{passive:false});
  shell.addEventListener('click',event=>{
    const unlink=event.target.closest('[data-action="mindmap-unlink"]');if(unlink){onUnlink?.(unlink.dataset.parent,unlink.dataset.child);return;}
    const source=event.target.closest('[data-map-source]');if(source){selectSource(source.dataset.mapSource);return;}
    const target=event.target.closest('[data-map-target]');if(target&&pendingSource){if(target.dataset.mapTarget!==pendingSource)onLink?.(pendingSource,target.dataset.mapTarget);selectSource('');return;}
    const control=event.target.closest('[data-map-control]');if(!control)return;
    if(control.dataset.mapControl==='arrange'){clearMindmapPositions(globalThis.localStorage,scope);onArrange?.();return;}
    if(control.dataset.mapControl==='fit'){fit();return;}
    if(control.dataset.mapControl==='in'||control.dataset.mapControl==='out'){const box=frame.getBoundingClientRect();zoomAt(viewport.zoom*(control.dataset.mapControl==='in'?1.2:.8),box.left+box.width/2,box.top+box.height/2);return;}
    if(control.dataset.mapControl==='minimap'){const box=control.getBoundingClientRect(),scale=Number(control.dataset.miniScale)||1,x=(event.clientX-box.left)/scale,y=(event.clientY-box.top)/scale;viewport.x=frame.clientWidth/2-x*viewport.zoom;viewport.y=frame.clientHeight/2-y*viewport.zoom;apply();}
  });
  shell.addEventListener('keydown',event=>{if(event.key==='Escape')selectSource('');if(event.key==='Enter'&&event.target.matches('[data-action="mindmap-unlink"]'))onUnlink?.(event.target.dataset.parent,event.target.dataset.child);});
  return {fit,focusStart};
}
