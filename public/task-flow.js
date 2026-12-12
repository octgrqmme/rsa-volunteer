import {priorityBadge} from './task-workload.js';
// Department membership and task dependencies are intentionally different edges.
export function renderTaskFlow(tasks, data, state, h) {
  const { esc, icon, statusPill, ownerName, date } = h;
  const departmentLabel = name => name === 'ส่วนกลาง' || String(name).startsWith('ฝ่าย') ? name : 'ฝ่าย' + (/^[A-Za-z]/.test(String(name)) ? ' ' : '') + name;
  const groups = [...data.departments.filter(d => !d.archived), { id: '', name: 'ยังไม่ระบุฝ่าย' }]
    .map(d => ({ ...d, tasks: tasks.filter(t => (t.department || '') === d.id) }))
    .filter(d => d.tasks.length);
  const page = Math.min(state.page, Math.max(0, Math.ceil(groups.length / 3) - 1));
  const visible = groups.slice(page * 3, page * 3 + 3);
  const complete = tasks.filter(t => t.status === 'done').length;
  const deps = tasks.filter(t => t.dependency).length;
  if (!tasks.length) return '<section class="panel empty-state"><h3>ไม่มีงานที่ตรงกับตัวกรอง</h3><p>ลองเลือกฝ่ายหรือสถานะอื่นเพื่อดูงาน</p></section>';
  return `<section class="flow-workspace panel" aria-label="บล็อกงานแยกตามฝ่าย">
    <div class="flow-topline"><div><span class="flow-live-dot"></span><strong>Project map</strong><span class="text-muted">จัดกลุ่มตามฝ่าย</span></div><div class="flow-controls"><button class="icon-button" data-action="flow-zoom" data-value="-0.1" aria-label="ย่อบล็อกงาน">−</button><button class="flow-zoom-label" data-action="flow-zoom" data-value="reset" aria-label="รีเซ็ตขนาดบล็อกงาน">${Math.round(state.zoom * 100)}%</button><button class="icon-button" data-action="flow-zoom" data-value="0.1" aria-label="ขยายบล็อกงาน">+</button></div></div>
    <p class="flow-mobile-hint">เลื่อนผังแนวนอนเพื่อดูบล็อกงานของทุกฝ่าย</p>
    <div class="flow-scroll"><div class="flow-canvas" style="zoom:${state.zoom}" data-group-count="${visible.length}">
      <div class="flow-origin"><div class="flow-project-orb">${icon('grid')}</div><div><small>PROJECT WORKSPACE</small><strong>R-SA Sci 46</strong></div><span class="pill blue">${tasks.length} งาน</span><a href="#proposal" class="flow-book-link">${icon('book')}สร้างเล่มโครงการ ${icon('arrow')}</a></div>
      <div class="flow-branches" aria-hidden="true"><div></div><div></div><div></div></div>
      <div class="flow-groups">${visible.map((d,index) => {
        const expanded = state.expanded.has(d.id);
        const shown = expanded ? d.tasks : d.tasks.slice(0,3);
        return `<section class="flow-group" style="--node-hue:${[225,178,257][index]}"><div class="flow-group-port" aria-hidden="true"></div><header class="flow-group-head"><span class="flow-group-symbol">${icon('users')}</span><div><h2>${esc(d.id ? departmentLabel(d.name) : d.name)}</h2><small>${d.tasks.filter(t=>t.status==='done').length} / ${d.tasks.length} งานเสร็จแล้ว</small></div><span class="flow-group-count">${d.tasks.length}</span></header><div class="flow-stack">${shown.map(t=>`<button class="flow-task" data-action="edit" data-kind="tasks" data-id="${esc(t.id)}"><span class="flow-task-symbol ${esc(t.status)}">${icon(t.status==='done'?'check':'plus')}</span><span class="flow-task-copy"><strong>${esc(t.title)}</strong><span class="flow-task-meta">${esc(ownerName(t.owner))} · ${date(t.due)}</span><span class="flow-task-tags">${statusPill(t.status)}${priorityBadge(t)}${t.blocked?'<span class="pill red">ติดปัญหา</span>':''}${t.archived?'<span class="pill gray">ประวัติ</span>':''}</span></span></button>`).join('')}</div>${d.tasks.length>3?`<button class="flow-expand" data-action="flow-expand" data-id="${esc(d.id)}">${expanded?'ย่อรายการ':`ดูอีก ${d.tasks.length-3} งาน`}${icon(expanded?'down':'plus')}</button>`:''}</section>`;
      }).join('')}</div>
    </div></div>
    <div class="flow-footer"><span><i class="flow-line-key"></i>เส้นแสดงการจัดกลุ่มฝ่าย ไม่ใช่ลำดับก่อน–หลัง</span><div class="flow-pagination"><button class="icon-button" data-action="flow-page" data-value="-1" ${page===0?'disabled':''} aria-label="ดูกลุ่มฝ่ายก่อนหน้า">‹</button><span>${page*3+1}–${Math.min(page*3+3,groups.length)} / ${groups.length} กลุ่ม</span><button class="icon-button" data-action="flow-page" data-value="1" ${page+1>=Math.ceil(groups.length/3)?'disabled':''} aria-label="ดูกลุ่มฝ่ายถัดไป">›</button></div></div>
  </section><div class="flow-insights"><section class="panel flow-readiness"><div class="panel-head"><h2>${icon('activity')} ความพร้อมของงาน</h2><span class="pill blue">${tasks.length ? Math.round(complete/tasks.length*100) : 0}%</span></div><div class="flow-status-bars">${[['todo','ยังไม่เริ่ม'],['progress','กำลังทำ'],['review','รอตรวจรับ'],['done','เสร็จแล้ว']].map(([s,l])=>{const count=tasks.filter(t=>t.status===s).length;return `<div><span>${l}</span><div class="flow-bar-track"><i class="${s}" style="width:${count/tasks.length*100}%"></i></div><strong>${count}</strong></div>`}).join('')}</div></section><section class="panel flow-review"><div class="panel-head"><h2>${icon('flag')} สิ่งที่ควรจัดการต่อ</h2><a href="#notes" class="inline-link">เปิด AAR ${icon('arrow')}</a></div><div class="flow-review-grid"><div><strong>${tasks.filter(t=>!t.owner).length}</strong><span>รอผู้รับผิดชอบ</span></div><div><strong>${tasks.filter(t=>!t.due).length}</strong><span>รอกำหนดส่ง</span></div><div><strong>${tasks.filter(t=>t.blocked).length}</strong><span>ติดปัญหา</span></div></div><p>${deps ? `${deps} งานมีข้อมูลความเชื่อมโยง — เปิดรายละเอียดงานเพื่อตรวจสอบ` : 'ยังไม่มีการระบุงานที่ต้องทำก่อนในข้อมูลชุดนี้'}</p></section></div>`;
}
