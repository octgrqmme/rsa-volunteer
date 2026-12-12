const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));

export function renderBookStepbar(steps, currentId, action, label) {
  const index=Math.max(0,steps.findIndex(([id])=>id===currentId));
  const current=steps[index];
  const progress=steps.length>1?Math.round(index/(steps.length-1)*100):100;
  return `<div class="book-stepbar"><div class="book-stepbar-heading"><div><span class="book-stepbar-kicker">เส้นทางการทำเล่ม</span><strong>${escapeHtml(current[1])}</strong></div><span class="book-stepbar-count">ขั้น ${index+1} / ${steps.length}</span></div><div class="book-progress-track" role="progressbar" aria-label="ขั้นที่กำลังดู" aria-valuemin="1" aria-valuemax="${steps.length}" aria-valuenow="${index+1}"><span class="book-progress-fill" style="--book-progress:${progress}%"></span></div><nav class="book-stepper" aria-label="${escapeHtml(label)}">${steps.map(([id,title,description],i)=>`<button type="button" class="book-step ${i===index?'active':i<index?'visited':''}" data-action="${escapeHtml(action)}" data-step="${escapeHtml(id)}" ${i===index?'aria-current="step"':''} title="${escapeHtml(description)}"><span class="book-step-number">${String(i+1).padStart(2,'0')}</span><span class="book-step-label">${escapeHtml(title)}</span></button>`).join('')}</nav><p class="book-stepbar-hint">แตะชื่อขั้นเพื่อไปยังส่วนนั้น · แถบนี้แสดงตำแหน่งที่กำลังดู ไม่ใช่การรับรองว่าข้อมูลครบแล้ว</p></div>`;
}
