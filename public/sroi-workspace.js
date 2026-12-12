import { fieldworkGroups, fieldworkRows, validateFieldwork, costValue, costSummary, costTypes, measurementSummary, fieldworkWarnings, fieldworkCsv, toCsv } from './sroi-fieldwork.js';
import { calculateSROI } from './sroi-model.js';

let view='collect', group='activities';
const settingsOf=data=>data.assessmentSettings?.find(row=>row.id==='assessment-settings')||{};
const fmt=value=>Number(value).toLocaleString('th-TH',{maximumFractionDigits:2});
const button=(label,action,extra='')=>`<button type="button" class="btn compact" data-sroi-action="${action}" ${extra}>${label}</button>`;
const departmentName=(data,id)=>data.departments?.find(d=>d.id===id)?.name||id||'ยังไม่ระบุฝ่าย';

export function renderSroiWorkspace(data,h,report,guide) {
  const settings=settingsOf(data), result=calculateSROI(data.outcomes||[],settings), rows=fieldworkRows(settings);
  return `<div class="sroi-workspace"><nav class="sroi-nav" aria-label="ส่วนงาน SROI">${[['collect','1. เก็บข้อมูล'],['outcomes','2. ประเมินผลลัพธ์'],['report','3. สรุปผล'],['guide','วิธีใช้']].map(([key,label])=>`<button class="${view===key?'active':''}" type="button" data-sroi-action="view" data-value="${key}" aria-pressed="${view===key}">${label}</button>`).join('')}</nav>
  ${view==='collect'?renderCollection(data,h,settings,rows):view==='outcomes'?renderOutcomes(data,h,result):view==='report'?report(data,h):guide()}
  </div>`;
}
function renderCollection(data,h,settings,rows) {
  const definition=fieldworkGroups[group], selected=rows.filter(row=>row.groupKey===group), costs=costSummary(settings), paired=measurementSummary(rows);
  const warnings=fieldworkWarnings(selected);
  return `<section class="panel sroi-collection"><div class="sroi-intro"><div><span class="evaluation-kicker">บันทึกหน้างาน</span><h2>วันนี้มีข้อมูลอะไรเพิ่ม?</h2><p>เลือกหมวด แล้วบันทึกเท่าที่รู้ได้เลย ข้อมูลยังไม่ครบเก็บเป็นฉบับร่างได้</p></div>${button('ดูผลประเมิน →','view','data-value="report"')}</div>
  <div class="sroi-categories">${Object.entries(fieldworkGroups).map(([key,item])=>`<button type="button" data-sroi-action="group" data-value="${key}" class="${group===key?'active':''}" aria-pressed="${group===key}"><span>${item.short}</span><strong>${rows.filter(row=>row.groupKey===key).length}<small> รายการ</small></strong></button>`).join('')}</div>
  <div class="sroi-collection-head"><div><h3>${definition.label}</h3><p>${definition.hint}</p></div><div class="sroi-actions"><button type="button" class="btn primary" data-sroi-action="new">+ เพิ่มรายการ</button>${button('ส่งออก CSV','export',`data-value="${group}"`)}</div></div>
  ${group==='costs'?`<div class="sroi-inline-summary"><strong>ต้นทุนที่กรอกครบ ฿${fmt(costs.total)}</strong><span>${costs.missing?`ยังรอยอด ${costs.missing} รายการ`:'ยังต้องตรวจบิลและรายการที่อาจขาด'}</span><span>${settings.investmentMode==='itemized'?'ใช้รายการเหล่านี้เป็นตัวหาร SROI':'ยังใช้ยอดรวมเดิม ไม่บวกต้นทุนนี้ซ้ำ'}</span><button class="btn compact" data-action="edit" data-kind="assessmentSettings" data-id="assessment-settings">เลือกฐานต้นทุน</button></div>`:''}
  ${group==='measurements'?`<p class="sroi-inline-summary">จับคู่ก่อน–หลังได้ ${paired.paired} คู่คน–ตัวชี้วัด · ยังมีฝั่งเดียว ${paired.unpaired} · ซ้ำจนจับคู่ไม่ได้ ${paired.ambiguous} <small>ยังไม่ใช่จำนวนคนที่เปลี่ยนแปลง ต้องกำหนดเกณฑ์และตรวจผลก่อน</small></p>`:''}
  ${warnings.length?`<details class="sroi-warning"><summary>พบ ${warnings.length} จุดที่ควรตรวจ</summary>${warnings.map(text=>`<p>${h.esc(text)}</p>`).join('')}</details>`:''}
  <div class="sroi-filter"><label>ค้นหาในหมวดนี้<input type="search" data-sroi-search placeholder="ชื่อรายการ รหัส หรือหลักฐาน"></label><label>สถานะ<select data-sroi-status><option value="all">ทั้งหมด</option><option value="draft">ฉบับร่าง</option><option value="verified">ตรวจแล้ว</option></select></label><span data-sroi-count>${selected.length} รายการ</span></div>
  <div class="sroi-records">${selected.length?selected.slice().reverse().map(row=>collectionCard(row,data,h)).join(''):`<div class="sroi-empty"><h3>ยังไม่มีข้อมูล${definition.short}</h3><p>ไม่ต้องเตรียมตารางก่อน เริ่มด้วยชื่อรายการ แล้วค่อยเติมข้อมูลที่เหลือ</p>${button('+ บันทึกรายการแรก','new')}</div>`}</div><p class="sroi-no-match" hidden>ไม่พบรายการตามคำค้นหาหรือตัวกรองนี้</p>
  <p class="field-note sroi-export-note">CSV ส่งออกทุกแถวในหมวดนี้ รวมฉบับร่าง ไม่จำกัดตามตัวกรอง · หัวตารางหนึ่งแถว ไม่มีแถวตกแต่งหรือยอดรวมแทรก เปิด Excel / Sheets ได้ทันที</p></section>`;
}
function collectionCard(row,data,h) {
  const details=fieldworkGroups[row.groupKey].fields.filter(field=>!['title','evidence','participantCodes','before','after'].includes(field.key)&&row[field.key]!==''&&row[field.key]!=null);
  const amount=row.groupKey==='costs'?costValue(row):null;
  return `<article class="sroi-record" data-sroi-row data-status="${h.esc(row.status)}" data-search="${h.esc(Object.values(row).join(' ').toLowerCase())}"><div class="sroi-record-top"><div><small>${h.esc(row.date||'ยังไม่ระบุวันที่')} · ${h.esc(departmentName(data,row.department))}</small><h4>${h.esc(row.title)}</h4></div><span class="pill ${row.status==='verified'?'green':'gray'}">${row.status==='verified'?'ตรวจแล้ว':'ฉบับร่าง'}</span></div>
  <div class="sroi-record-facts">${details.slice(0,4).map(field=>`<span>${h.esc(field.label)}: <b>${h.esc(field.options?.find(([key])=>key===row[field.key])?.[1]??row[field.key])}</b></span>`).join('')}${row.groupKey==='costs'?`<strong>${amount==null?'รอจำนวน / อัตรา':`฿${fmt(amount)}`}</strong>`:''}</div>
  <div class="sroi-record-bottom"><small>${h.esc(row.evidence?`หลักฐาน: ${row.evidence}`:'ยังไม่แนบเลขอ้างอิงหลักฐาน')}</small>${button('เปิด / แก้ไข','edit',`data-id="${h.esc(row.id)}"`)}</div></article>`;
}
function renderOutcomes(data,h,result) {
  return `<section class="panel sroi-collection"><div class="sroi-collection-head"><div><h2>อะไรเปลี่ยนไปจากการทำค่าย?</h2><p>นำข้อมูลที่เก็บมาเขียนเป็นผลลัพธ์ ไม่จำเป็นต้องตีราคาทุกเรื่อง</p></div><div class="sroi-actions">${h.addButton('outcomes','เพิ่มผลลัพธ์')}${button('ส่งออก CSV','export','data-value="outcomes"')}</div></div>
  <div class="sroi-filter"><label>ค้นหาผลลัพธ์<input type="search" data-sroi-search placeholder="ชื่อผลลัพธ์ รหัส หรือกลุ่มคน"></label><label>สถานะ<select data-sroi-status><option value="all">ทั้งหมด</option><option value="draft">รอเติม / ตรวจข้อมูล</option><option value="verified">ตรวจแล้ว</option></select></label><span data-sroi-count>${result.rows.length} รายการ</span></div><div class="sroi-records">
  ${result.rows.map(row=>`<article class="sroi-record" data-sroi-row data-status="${row.record.status==='verified'&&row.reviewReady?'verified':'draft'}" data-search="${h.esc([row.record.title,row.record.referenceCode,row.record.stakeholder].join(' ').toLowerCase())}"><div class="sroi-record-top"><div><small>${h.esc(row.record.referenceCode||'ยังไม่มีรหัส')} · ${h.esc(row.record.stakeholder||'ยังไม่ระบุกลุ่ม')}</small><h4>${h.esc(row.record.title)}</h4></div><span class="pill ${row.reviewReady?'green':'amber'}">${row.mode==='qualitative'?'เชิงคุณภาพ':row.mode==='excluded'?'ไม่นับ':row.presentValue==null?'รอข้อมูล':`฿${fmt(row.presentValue)}`}</span></div><p>${h.esc(row.reviewMissing.length?`เติมต่อ: ${row.reviewMissing.slice(0,2).join(' / ')}${row.reviewMissing.length>2?` และอีก ${row.reviewMissing.length-2} ข้อ`:''}`:row.record.status==='verified'?'ทีมตรวจแล้ว':'ข้อมูลครบ รอทีมตรวจ')}</p><div class="sroi-record-bottom"><small>${h.esc(row.record.indicator||'ระบุว่าจะวัดความเปลี่ยนแปลงอย่างไร')}</small><button class="btn compact" data-action="edit" data-kind="outcomes" data-id="${h.esc(row.record.id)}">เปิด / แก้ไข</button></div></article>`).join('')||'<div class="sroi-empty">ยังไม่มีผลลัพธ์ · กดเพิ่มแล้วบันทึกชื่อไว้ก่อนได้</div>'}
  </div><p class="sroi-no-match" hidden>ไม่พบผลลัพธ์ตามตัวกรอง</p><p class="field-note sroi-export-note">CSV รวมทุกผลลัพธ์ ทั้งฉบับร่าง เชิงคุณภาพ และรายการไม่นับ ช่องที่ไม่ทราบจะว่าง ไม่แทนด้วยศูนย์</p></section>`;
}
export function outcomesCsv(data) {
  const settings=settingsOf(data), result=calculateSROI(data.outcomes||[],settings);
  return toCsv(['รหัสผลลัพธ์','ผลลัพธ์','กลุ่มผู้มีส่วนได้ส่วนเสีย','ฝ่าย','รูปแบบ','ทิศทาง','ตัวชี้วัด','จำนวน','หน่วย','มูลค่าต่อหน่วยต่อปี (บาท)','ที่มามูลค่า','เกิดขึ้นเอง (%)','ส่วนผู้อื่น (%)','แทนที่ (%)','อายุผล (ปี)','ลดลงต่อปี (%)','อัตราคิดลด (%)','มูลค่าปัจจุบัน (บาท)','หลักฐาน','ลิงก์หลักฐาน','เหตุผลไม่ตีราคา/ไม่นับ','ข้อจำกัดและสมมติฐาน','สถานะตรวจ'],result.rows.map(row=>{const r=row.record;return [r.referenceCode,r.title,r.stakeholder,departmentName(data,r.department),{monetized:'ตีราคา',qualitative:'เชิงคุณภาพ',excluded:'ไม่นับ'}[row.mode],r.direction==='negative'?'ด้านลบ':'ด้านบวก',r.indicator,r.quantity,r.unit,r.proxyValue,r.proxySource,r.deadweight,r.attribution,r.displacement,row.duration,r.dropoff,settings.discountRate,row.presentValue,r.evidenceReference,r.evidenceUrl,r.scopeReason,r.notes,r.status==='verified'?'ทีมตรวจแล้ว':'ฉบับร่าง'];}));
}
function downloadCsv(text,name) {
  const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function bindSroiWorkspace({getData,render,api,refresh,canEdit,toast,h}) {
  function filter() {
    const root=document.querySelector('.sroi-workspace');if(!root)return;
    const query=(root.querySelector('[data-sroi-search]')?.value||'').toLowerCase().trim(), status=root.querySelector('[data-sroi-status]')?.value||'all';
    let count=0;
    root.querySelectorAll('[data-sroi-row]').forEach(row=>{row.hidden=!(row.dataset.search.includes(query)&&(status==='all'||row.dataset.status===status));if(!row.hidden)count++;});
    if(root.querySelector('[data-sroi-count]'))root.querySelector('[data-sroi-count]').textContent=`${count} รายการ`;
    const empty=root.querySelector('.sroi-no-match');if(empty)empty.hidden=count>0||!root.querySelector('[data-sroi-row]');
  }
  document.addEventListener('input',e=>{if(e.target.matches('[data-sroi-search]'))filter();});
  document.addEventListener('change',e=>{if(e.target.matches('[data-sroi-status]'))filter();});
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-sroi-action]');if(!el)return;
    const action=el.dataset.sroiAction,data=getData();
    if(action==='view'){view=el.dataset.value;render();return;}
    if(action==='group'){group=el.dataset.value;render();return;}
    if(action==='export'){const key=el.dataset.value;downloadCsv(key==='outcomes'?outcomesCsv(data):fieldworkCsv(key,settingsOf(data),data.departments),`R-SA-SROI-${key}.csv`);return;}
    if(!['new','edit'].includes(action))return;
    if(!canEdit()){toast('ข้อมูลภาคสนามบันทึกได้โดยผู้ดูแล หรือเลขานุการที่ได้รับสิทธิ์การประเมิน');return;}
    openCollectionEditor(data,el.dataset.id);
  });
  function openCollectionEditor(data,id) {
    const snapshot=settingsOf(data), rows=fieldworkRows(snapshot), existing=rows.find(row=>row.id===id);
    if(id&&!existing){toast('ไม่พบรายการ กรุณาโหลดข้อมูลใหม่');return;}
    const groupKey=existing?.groupKey||group, definition=fieldworkGroups[groupKey];
    const record=existing||{id:crypto.randomUUID(),groupKey,status:'draft',costType:'cash'};
    const control=field=>field.type==='select'?h.select(field.key,field.label,field.options,record[field.key]??field.options[0][0]):h.field(field.key,field.label,record[field.key],field.type,field.type==='textarea'||field.key==='title',`${field.key==='title'?'required ':''}${field.type==='number'?'min="0" max="1000000000000" step="any"':'maxlength="3000"'}`);
    const dialog=document.querySelector('#editor');dialog.className='dialog sroi-field-dialog';
    dialog.innerHTML=`<form id="sroi-field-form"><div class="dialog-head"><div><div class="eyebrow">${h.esc(definition.short)}</div><h2 id="dialog-title">${id?'แก้ไขบันทึก':'เพิ่มบันทึก'}</h2><p>${definition.hint}</p></div><button type="button" class="icon-button" data-action="close-dialog" aria-label="ปิด">×</button></div><div class="dialog-body"><p class="field-note">บังคับเฉพาะชื่อรายการ ที่เหลือทยอยเติมได้ · ไม่ทราบให้เว้นว่าง · ใช้รหัสแทนชื่อเด็ก</p><div class="form-grid">${definition.fields.map(field=>`<div class="sroi-field ${field.type==='textarea'||field.key==='title'?'full':''}" data-field="${field.key}">${control(field)}</div>`).join('')}${h.departmentField(record.department)}</div><div class="sroi-live" data-cost-preview hidden></div><details class="sroi-form-details"><summary>เชื่อมผลลัพธ์และบันทึกเพิ่มเติม</summary><div class="form-grid">${h.field('outcomeCode','รหัสผลลัพธ์ที่เกี่ยวข้อง (ถ้ามี)',record.outcomeCode,'text',true,'placeholder="OUT001"')}${h.field('notes','ข้อจำกัด / สิ่งที่ยังขาด',record.notes,'textarea',true)}</div></details>${h.select('status','สถานะ',[['draft','ฉบับร่าง · เติมภายหลังได้'],['verified','ตรวจข้อมูลรายการนี้แล้ว']],record.status)}<p class="form-error" id="sroi-field-error" role="alert"></p></div><div class="dialog-footer"><span>บันทึกเท่าที่ทราบได้</span><div class="dialog-actions"><button type="button" class="btn" data-action="close-dialog">ยกเลิก</button><button type="submit" class="btn primary">บันทึก</button></div></div></form>`;
    const form=dialog.querySelector('form');
    if(id){
      const remove=document.createElement('button');remove.type='button';remove.className='btn';remove.textContent='ลบรายการ';
      form.querySelector('.dialog-footer').prepend(remove);
      remove.addEventListener('click',async()=>{
        if(!canEdit()||!confirm(`ลบบันทึก “${record.title}” ใช่ไหม? รายการอื่นจะไม่เปลี่ยน`))return;
        const submit=form.querySelector('[type="submit"]');remove.disabled=submit.disabled=true;
        try{
          const payload={fieldworkJson:JSON.stringify(rows.filter(row=>row.id!==id)),version:snapshot.version};
          if(groupKey==='costs')payload.investmentConfirmed=false;
          await api('/api/records/assessmentSettings/assessment-settings',{method:'PATCH',body:JSON.stringify(payload)});
          dialog.close();await refresh();toast('ลบบันทึกที่เลือกแล้ว');
        }catch(error){form.querySelector('#sroi-field-error').textContent=error.status===409?'มีการแก้ข้อมูลจากอีกแท็บ ระบบยังไม่ลบรายการ กรุณาเปิดใหม่':error.message;remove.disabled=submit.disabled=false;}
      });
    }
    const costControls=()=>{
      if(groupKey!=='costs')return;
      const volunteer=form.elements.costType.value==='volunteer';
      for(const key of ['amount','hours','rate']){const hidden=key==='amount'?volunteer:!volunteer;form.querySelector(`[data-field="${key}"]`).hidden=hidden;form.elements[key].disabled=hidden;}
      const draft={costType:form.elements.costType.value};for(const key of ['amount','hours','rate'])draft[key]=form.elements[key].value===''?null:Number(form.elements[key].value);
      const value=costValue(draft), preview=form.querySelector('[data-cost-preview]');preview.hidden=false;preview.textContent=value==null?'ยังไม่ทราบต้นทุน · เก็บร่างไว้ได้':`ต้นทุนรายการนี้ ฿${fmt(value)}${volunteer?' (ชั่วโมงรวม × อัตรา)':''}`;
    };
    form.addEventListener('input',costControls);form.addEventListener('change',costControls);costControls();
    form.addEventListener('submit',async event=>{
      event.preventDefault();if(!canEdit()){toast('ไม่มีสิทธิ์บันทึก');return;}
      const submit=form.querySelector('[type="submit"]'), error=form.querySelector('#sroi-field-error');
      submit.disabled=true;error.textContent='';
      try{
        const updated={id:record.id,groupKey,...Object.fromEntries(new FormData(form))};
        for(const field of definition.fields.filter(f=>f.type==='number'))updated[field.key]=form.elements[field.key].disabled||form.elements[field.key].value===''?null:Number(form.elements[field.key].value);
        const next=id?rows.map(row=>row.id===id?updated:row):[...rows,updated];
        const payload={fieldworkJson:JSON.stringify(next),version:snapshot.version};
        // Changing cost evidence/amount invalidates confirmation, not unrelated outcomes.
        if(groupKey==='costs')payload.investmentConfirmed=false;
        validateFieldwork({...snapshot,...payload});
        await api('/api/records/assessmentSettings/assessment-settings',{method:'PATCH',body:JSON.stringify(payload)});
        dialog.close();await refresh();toast('บันทึกข้อมูลภาคสนามแล้ว');
      }catch(errorValue){error.textContent=errorValue.status===409?'มีคนแก้ข้อมูลระหว่างที่คุณกรอก ระบบไม่ได้ทับข้อมูล เก็บข้อความนี้ไว้แล้วเปิดรายการใหม่อีกครั้ง':errorValue.message;submit.disabled=false;}
    });
    if(!dialog.open)dialog.showModal();
  }
}
