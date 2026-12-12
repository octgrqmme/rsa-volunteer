import { renderSroi, sroiForm } from './sroi-ui.js';
export { calculateOutcome, calculateSROI } from './sroi-model.js';

const carbonCategories = [
  ['travel', 'การเดินทาง', 'truck'],
  ['electricity', 'ไฟฟ้า', 'activity'],
  ['fuel', 'เชื้อเพลิง', 'tool'],
  ['food', 'อาหาร', 'coffee'],
  ['waste', 'ขยะ', 'box'],
  ['materials', 'วัสดุ', 'leaf'],
];

const hasText = value => typeof value === 'string' && value.trim().length > 0;
const nonnegative = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const percent = value => nonnegative(value) && value <= 100;
const format = value => Number(value).toLocaleString('th-TH', { maximumFractionDigits: 2 });
const sourceUnit = value => String(value ?? '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();

export function factorUnitMatches(unit, factorUnit) {
  return hasText(unit) && sourceUnit(factorUnit) === `kgco2e/${sourceUnit(unit)}`;
}


export function calculateCarbonRecord(record) {
  const missing = [];
  if (!nonnegative(record.amount)) missing.push('ปริมาณกิจกรรม');
  if (!hasText(record.unit)) missing.push('หน่วยกิจกรรม');
  if (!nonnegative(record.factor)) missing.push('ค่าการปล่อย');
  if (!factorUnitMatches(record.unit, record.factorUnit)) missing.push('หน่วยค่าการปล่อยที่ตรงกัน');
  if (!hasText(record.factorSource)) missing.push('แหล่งค่าการปล่อย');
  const complete = missing.length === 0;
  return { complete, missing, emissions: complete ? record.amount * record.factor : null };
}

export function calculateCarbon(records = []) {
  const rows = records.map(record => ({ record, ...calculateCarbonRecord(record) }));
  const completeRows = rows.filter(row => row.complete);
  return {
    rows,
    total: completeRows.length ? completeRows.reduce((sum, row) => sum + row.emissions, 0) : null,
    completeCount: completeRows.length,
    incompleteCount: rows.length - completeRows.length,
    verifiedCount: records.filter(record => record.status === 'verified').length,
    categories: carbonCategories.map(([id, label, icon]) => ({
      id, label, icon,
      count: records.filter(record => record.category === id).length,
      completeCount: completeRows.filter(row => row.record.category === id).length,
      emissions: completeRows.filter(row => row.record.category === id).reduce((sum, row) => sum + row.emissions, 0),
    })),
  };
}

function statusLabel(record) {
  return record.status === 'verified'
    ? '<span class="pill green">ทีมตรวจข้อมูลแล้ว</span>'
    : '<span class="pill gray">ฉบับร่าง</span>';
}

function emptyState(icon, title, text, kind, label, h) {
  return `<div class="evaluation-empty"><span class="evaluation-empty-icon">${h.icon(icon)}</span><h3>${title}</h3><p>${text}</p>${h.addButton(kind, label)}</div>`;
}

function editButton(kind, id, label, h) {
  return `<button class="btn" data-action="edit" data-kind="${kind}" data-id="${h.esc(id)}">${h.icon('settings')}${label}</button>`;
}

function evidenceLink(value, h) {
  if (!hasText(value)) return '<span class="text-muted">รอหลักฐาน</span>';
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol)) return '<span class="text-muted">ตรวจสอบลิงก์</span>';
    return `<a class="evaluation-evidence" href="${h.esc(url.href)}" target="_blank" rel="noopener">${h.icon('external')}หลักฐาน</a>`;
  } catch { return '<span class="text-muted">ตรวจสอบลิงก์</span>'; }
}

function summaryCard(label, value, foot, icon, h, primary = false) {
  return h.stat(label, value, foot, icon, primary);
}


function renderCarbon(data, h) {
  const result = calculateCarbon(data.carbon || []);
  const largest = Math.max(0, ...result.categories.map(category => category.emissions));
  const categoryLabel = id => carbonCategories.find(category => category[0] === id)?.[1] || id;
  return `<div class="evaluation-stats">
    ${summaryCard('การปล่อยที่คำนวณได้', result.total === null ? '—' : `${format(result.total)}<small>kgCO₂e</small>`, `${result.completeCount} รายการที่ข้อมูลครบ`, 'leaf', h, true)}
    ${summaryCard('รายการกิจกรรม', result.rows.length, `${result.categories.filter(category => category.count).length} จาก 6 หมวดมีข้อมูล`, 'activity', h)}
    ${summaryCard('รอข้อมูลเพิ่มเติม', result.incompleteCount, 'รายการเหล่านี้ยังไม่รวมในยอดคำนวณ', 'clock', h)}
    ${summaryCard('ทีมตรวจข้อมูลแล้ว', `${result.verifiedCount}<small> / ${result.rows.length}</small>`, 'ตรวจปริมาณ หน่วย และที่มาของค่า EF', 'check', h)}
    </div>
    <div class="evaluation-grid"><section class="panel evaluation-primary-panel"><div class="panel-head"><div><h2>กิจกรรมและการใช้ทรัพยากร</h2><small>ปริมาณกิจกรรม × ค่าการปล่อยที่อ้างอิงได้</small></div>${h.addButton('carbon', 'บันทึกกิจกรรม')}</div>
      ${result.rows.length ? `<div class="table-wrap"><table class="evaluation-table"><thead><tr><th>กิจกรรม</th><th>ปริมาณ / ค่าการปล่อย</th><th>kgCO₂e</th><th>ข้อมูล</th></tr></thead><tbody>${result.rows.map(({ record, complete, missing, emissions }) => `<tr class="table-row" role="button" tabindex="0" aria-label="แก้ไขกิจกรรม ${h.esc(record.title)}" data-action="edit" data-kind="carbon" data-id="${h.esc(record.id)}"><td><strong>${h.esc(record.title)}</strong><small>${h.esc(categoryLabel(record.category))}${record.date ? ` · ${h.esc(record.date)}` : ''}</small></td><td>${record.amount === null || record.amount === undefined ? '—' : format(record.amount)} ${h.esc(record.unit)}<small>EF ${record.factor === null || record.factor === undefined ? '—' : format(record.factor)} ${h.esc(record.factorUnit)}</small></td><td class="evaluation-number">${complete ? format(emissions) : '—'}</td><td>${statusLabel(record)}<small>${complete ? 'ข้อมูลคำนวณครบ' : h.esc(missing.join(' · '))}</small>${evidenceLink(record.evidenceUrl, h)}</td></tr>`).join('')}</tbody></table></div>` : emptyState('leaf', 'ทุกกิจกรรมมีข้อมูลให้เรียนรู้', 'เริ่มจากระยะทางเดินทาง ไฟฟ้า เชื้อเพลิง อาหาร ขยะ หรือวัสดุ พร้อมเก็บหลักฐานปริมาณที่ใช้', 'carbon', 'บันทึกกิจกรรมแรก', h)}
    </section><aside class="panel evaluation-method"><span class="evaluation-kicker">ภาพรวมตามหมวด</span><h3>แหล่งการปล่อย<br>ของกิจกรรมที่บันทึก</h3><div class="evaluation-categories">${result.categories.map(category => `<div class="evaluation-category"><div><span>${h.icon(category.icon)}${category.label}</span><strong>${category.completeCount ? format(category.emissions) : '—'}</strong></div><div class="evaluation-bar"><span style="width:${largest ? category.emissions / largest * 100 : 0}%"></span></div><small>${category.completeCount}/${category.count} รายการข้อมูลครบ · kgCO₂e</small></div>`).join('')}</div></aside></div>
    <div class="evaluation-note">${h.icon('info')}<p>ยอดนี้รวมเฉพาะกิจกรรมที่มีปริมาณ หน่วย และค่าการปล่อยครบ ยังไม่ใช่คาร์บอนฟุตพริ้นท์ที่ผ่านการรับรอง การสรุปว่าลดการปล่อยได้ต้องมีข้อมูลฐานเปรียบเทียบที่ใช้ขอบเขตและวิธีเดียวกัน <a href="https://ghgprotocol.org/calculation-tools-faq" target="_blank" rel="noopener">อ่านแนวทาง GHG Protocol</a></p></div>`;
}

function renderKPI(data, h) {
  const metrics = data.metrics || [];
  const deptName = id => data.departments?.find(row => row.id === id)?.name || 'ยังไม่ระบุฝ่าย';
  return `<div class="evaluation-stats evaluation-stats-three">
      ${summaryCard('อัตราเข้าร่วมตามเป้า', '≥80<small>%</small>', 'เป้าหมายจากเอกสารโครงการ', 'users', h, true)}
      ${summaryCard('งานฟื้นฟูสำเร็จตามแผน', '≥80<small>%</small>', 'เป้าหมายจากเอกสาร ยังไม่มีผลจริง', 'tool', h)}
      ${summaryCard('ความพึงพอใจเฉลี่ย', '≥4<small>/ 5</small>', 'เป้าหมายจากเอกสาร ยังไม่มีผลจริง', 'heart', h)}
    </div>
    <section class="panel"><div class="panel-head"><div><h2>ตัวชี้วัดที่ทีมติดตาม</h2><small>${metrics.length} รายการ · บันทึกค่าเริ่มต้น เป้าหมาย และผลจริง</small></div>${h.addButton('metrics', 'เพิ่มตัวชี้วัด')}</div>
      ${metrics.length ? `<div class="table-wrap"><table class="evaluation-table"><thead><tr><th>ตัวชี้วัด</th><th>ค่าเริ่มต้น</th><th>เป้าหมาย</th><th>ผลจริง</th><th>สถานะ</th></tr></thead><tbody>${metrics.map(record => `<tr class="table-row" tabindex="0" role="button" aria-label="แก้ไขตัวชี้วัด ${h.esc(record.title)}" data-action="edit" data-kind="metrics" data-id="${h.esc(record.id)}"><td><strong>${h.esc(record.title)}</strong><small>${h.esc(record.category || 'KPI')} · ${h.esc(deptName(record.department))}</small></td><td>${h.num(record.baseline)}</td><td>${h.num(record.target)} ${h.esc(record.unit)}</td><td>${h.num(record.actual)} ${h.esc(record.unit)}</td><td><span class="pill gray">${h.esc(record.status || 'เตรียมเครื่องมือ')}</span>${evidenceLink(record.evidenceUrl, h)}</td></tr>`).join('')}</tbody></table></div>` : emptyState('chart', 'เป้าหมายชัด เก็บผลได้ตรงกัน', 'กำหนดตัวชี้วัด ผู้รับผิดชอบ และวิธีเก็บข้อมูลก่อนเริ่มค่าย เว้นผลจริงไว้จนกว่าจะมีข้อมูล', 'metrics', 'สร้างตัวชี้วัดแรก', h)}
    </section><div class="evaluation-note">${h.icon('info')}<p>ค่าด้านบนเป็นเป้าหมายในเอกสารโครงการ ไม่ใช่ผลการดำเนินงาน ตัวชี้วัดที่ยังไม่มีผลจริงควรเว้นว่าง และรายการที่เพิ่มในหน้านี้เป็นข้อมูลที่ทีมบันทึกในเว็บ</p></div>`;
}

export function renderEvaluation(data, view = 'sroi', h) {
  const current = ['sroi', 'carbon', 'kpi'].includes(view) ? view : 'sroi';
  return h.heading('ผลลัพธ์ที่เราสร้างร่วมกัน', 'เชื่อมสิ่งที่ทีมลงมือทำ กับคุณค่าที่ส่งต่อถึงชุมชน', '', 'การประเมินโครงการ')
    + `<div class="evaluation-tabs" role="group" aria-label="มุมมองการประเมิน">${[['sroi', 'heart', 'SROI', 'คุณค่าทางสังคม'], ['carbon', 'leaf', 'Low Carbon', 'การใช้ทรัพยากร'], ['kpi', 'chart', 'KPI', 'ตัวชี้วัดโครงการ']].map(([id, icon, title, subtitle]) => `<button class="evaluation-tab ${current === id ? 'active' : ''}" aria-pressed="${current === id}" data-action="evaluation-view" data-value="${id}">${h.icon(icon)}<span><strong>${title}</strong><small>${subtitle}</small></span>${h.icon('chevron')}</button>`).join('')}</div>`
    + (current === 'carbon' ? renderCarbon(data, h) : current === 'kpi' ? renderKPI(data, h) : renderSroi(data, h));
}

export function evaluationForm(kind, record = {}, h) {
  const { field, select, departmentField } = h;
  const status = () => select('status', 'สถานะข้อมูล', [['draft', 'ฉบับร่าง'], ['verified', 'ทีมตรวจข้อมูลแล้ว']], record.status || 'draft');
  const number = (name, label, full = false) => field(name, label, record[name], 'number', full, 'min="0" step="any"');
  const percentage = (name, label) => field(name, label, record[name], 'number', false, 'min="0" max="100" step="any"');
  if (kind === 'assessmentSettings' || kind === 'outcomes') return sroiForm(kind, record, h);
  if (kind === 'carbon') return `<div class="form-grid">
    ${field('title', 'กิจกรรม / การใช้ทรัพยากร', record.title, 'text', true, 'required maxlength="250"')}
    ${select('category', 'หมวดกิจกรรม', carbonCategories.map(([id, label]) => [id, label]), record.category || 'travel')}
    ${departmentField(record.department)}
    ${field('date', 'วันที่เกิดกิจกรรม', record.date, 'date')}${status()}
    ${number('amount', 'ปริมาณกิจกรรม')}
    ${field('unit', 'หน่วยกิจกรรม', record.unit, 'text', false, 'placeholder="เช่น kWh, ลิตร, คน·กม."')}
    ${number('factor', 'ค่าการปล่อย (Emission factor)')}
    ${field('factorUnit', 'หน่วยของค่าการปล่อย', record.factorUnit, 'text', false, 'placeholder="เช่น kgCO2e/kWh"')}
    ${field('factorSource', 'แหล่งค่าการปล่อย / รุ่นหรือปีข้อมูล', record.factorSource, 'textarea', true, 'placeholder="ระบุหน่วยงาน แหล่งอ้างอิง ปีหรือรุ่น และประเภทกิจกรรมที่ตรงกัน"')}
    ${field('evidenceUrl', 'ลิงก์หลักฐานปริมาณกิจกรรม', record.evidenceUrl, 'url', true, 'placeholder="https://…"')}
    ${field('notes', 'วิธีวัด / ขอบเขต / แนวทางลดการใช้', record.notes, 'textarea', true)}
    </div><p class="field-note">ใช้หน่วยค่าการปล่อยในรูป kgCO2e/หน่วยกิจกรรม เช่น ปริมาณเป็น kWh ให้ใช้ kgCO2e/kWh หากต้นทางใช้ gCO2e ต้องแปลงเป็น kgCO2e ก่อน และระบุการแปลงในหมายเหตุ ระบบไม่เติมค่า EF หรือปริมาณที่ยังไม่ทราบ ก่อนเลือก “ทีมตรวจข้อมูลแล้ว” ต้องมีข้อมูลคำนวณ แหล่งอ้างอิง และลิงก์หลักฐานครบ</p>`;
  return null;
}
