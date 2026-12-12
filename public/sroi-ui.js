import { calculateOutcome, calculateSROI, sroiHasText } from './sroi-model.js';
import { expenseEntries } from './expense-ledger.js';
import { renderSroiWorkspace } from './sroi-workspace.js';
import { costSummary } from './sroi-fieldwork.js';

const fmt = value => Number(value).toLocaleString('th-TH', { maximumFractionDigits: 2 });
const settingsOf = data => data.assessmentSettings?.find(row => row.id === 'assessment-settings') || {};
export function sroiExpenseReference(data) {
  const entries = (data.budget || []).flatMap(row => expenseEntries(row).filter(entry => !entry.voided));
  return { count: entries.length, amount: entries.reduce((total, entry) => total + (Number.isFinite(entry.amount) ? entry.amount : 0), 0) };
}
function guide() {
  return `<details class="panel sroi-guide"><summary>วิธีใช้ SROI · เริ่มเก็บข้อมูลอย่างไร และกรณีที่มักกรอกพลาด</summary><div class="sroi-guide-body">
    <ol><li><strong>กำหนดขอบเขตและต้นทุน</strong> ระบุพื้นที่ กลุ่มคน ช่วงเวลา และประเมินผลจริงหรือคาดการณ์ ต้นทุนรวมเงินที่จ่ายจริง ของสนับสนุนที่ตีราคาได้ และเวลาอาสาที่มีหลักฐาน อย่ารวมงบตั้งต้นกับยอดจ่ายซ้ำ</li>
    <li><strong>เก็บข้อมูลในแท็บ “เก็บข้อมูล”</strong> เลือกกิจกรรม แบบวัด งานส่งมอบ ต้นทุน/แรงงาน หรือติดตามผล ใช้รหัสคนเดิม S001 / V001 กิจกรรม ACT001 จุดส่งมอบ AREA001 และผลลัพธ์ OUT001 คนเข้าหลายกิจกรรมไม่ใช่หลายคน เก็บตารางชื่อจริงแยก ไม่ใส่ชื่อเด็กในช่องหลักฐานร่วม</li>
    <li><strong>เพิ่มผลลัพธ์หนึ่งชนิดต่อรายการ</strong> เช่น “นักเรียนอ่านโจทย์ได้ดีขึ้นตามเกณฑ์” ไม่ใช่เพียง “จัดกิจกรรมแล้ว” ช่องจำนวนใช้ผู้ที่เปลี่ยนแปลงจริง ไม่ใช่จำนวนผู้มาเข้าร่วมทั้งหมด</li>
    <li><strong>ทยอยเติมและบันทึกฉบับร่าง</strong> ไม่ต้องมีราคา ลิงก์ หรือค่าทุกช่องตั้งแต่ครั้งแรก เลือก “บันทึกเชิงคุณภาพ” เมื่อยังไม่ตีราคา พร้อมบอกเหตุผล ข้อมูลจะไม่หายและยังเห็นในรายงาน</li>
    <li><strong>ตรวจหลักฐานก่อนสรุป</strong> เปรียบเทียบก่อน–หลังด้วยรหัสและคำถามเดิม พร้อมติดตามผล ถ้าไม่มีข้อมูลก่อนกิจกรรมให้บอกข้อจำกัด ห้ามสร้างคะแนนย้อนหลัง ความพึงพอใจอย่างเดียวไม่ยืนยันการเปลี่ยนแปลง</li>
    <li><strong>ตรวจต้นทุน การนับซ้ำ และความไว</strong> เมื่อข้อมูลคำนวณครบ เว็บจะแสดงประมาณการ แต่จะพร้อมสรุปภายในเมื่อทีมตรวจข้อมูลและยืนยันขอบเขต ใช้ค่าที่มีเหตุผลหลายกรณีเพื่อตรวจว่าข้อสรุปเปลี่ยนหรือไม่ โดยไม่แก้ค่าจริงเพื่อให้ผลสูงขึ้น</li></ol>
    <div class="table-wrap"><table class="evaluation-table"><thead><tr><th>กรณีที่พบ</th><th>กรอกอย่างไร</th></tr></thead><tbody>
    <tr><td>ยังไม่รู้ / ยืนยันว่าไม่มีผล</td><td>ไม่รู้ = เว้นว่าง; ยืนยันว่าไม่มี = 0 พร้อมเหตุผล ไม่ใช้ศูนย์เพื่อให้ผ่าน</td></tr>
    <tr><td>เปอร์เซ็นต์จาก Excel</td><td>ในเว็บกรอก 20 หมายถึง 20% ไม่ใช่ 0.2 (Excel ใช้ 20%)</td></tr>
    <tr><td>ไม่มีลิงก์ออนไลน์</td><td>ใช้เลขแบบวัด เลขบันทึกส่งมอบ ชื่อไฟล์และผู้เก็บหลักฐานแทนได้ ไม่ต้องเปิดข้อมูลเด็กเป็นสาธารณะ</td></tr>
    <tr><td>ผลครั้งเดียว / หลายปี</td><td>ครั้งเดียวใช้ 1 ปี ไม่ต้องกรอกการลดลง; หลายปีระบุอายุผลและการลดลงทุกปี อย่านำยอดหลายปีไปใส่ราคา “ต่อปี” ซ้ำอีก</td></tr>
    <tr><td>ผลเสีย / ไม่ตีราคา / นอกขอบเขต</td><td>ผลเสียเลือกด้านลบแล้วใส่จำนวนบวก ระบบหักให้; ไม่ตีราคาก็เก็บคำอธิบายไว้; ไม่นับต้องมีเหตุผลและยังแสดงจำนวนรายการที่ตัดออก</td></tr>
    <tr><td>ข้อมูลขาดบางคน / ตามไม่เจอ</td><td>บันทึกข้อจำกัดและจำนวนที่ติดตามได้จริง ไม่ขยายผลให้ทั้งกลุ่มโดยอัตโนมัติ ถ้าคาดการณ์ให้ตั้งประเภทการประเมินเป็นคาดการณ์</td></tr>
    <tr><td>ชั่วโมงอาสา / บริจาค / คืนเงิน</td><td>ชั่วโมงไม่มีอัตรายังไม่ใช่ต้นทุนศูนย์; ของที่ซื้อด้วยบิลแล้วห้ามนับเป็นบริจาคซ้ำ; ใช้ต้นทุนสุทธิหลังคืนเงิน และอธิบายรายการปรับยอด</td></tr>
    </tbody></table></div><p>สูตร: จำนวน × มูลค่าต่อหน่วยต่อปี × (1 − เกิดขึ้นเอง) × (1 − ผู้อื่น) × (1 − แทนที่) จากนั้นลดผลของปีถัดไปและคิดลดปลายปี ผลรวมปัจจุบัน ÷ ต้นทุน ผลต่ำกว่า 1 หรือติดลบแสดงได้ตามข้อมูล ไม่ใช่ความผิดพลาดของสูตร</p>
    <a href="https://www.socialvalueint.org/guide-to-sroi" target="_blank" rel="noopener">คู่มือ Social Value International</a> · <a href="https://www.socialvalueint.org/sroi-value-map" target="_blank" rel="noopener">Value Map และการคิดลด</a>
    <p class="field-note">ระบบเป็นเครื่องมือช่วยประเมิน ไม่ใช่การรับรองภายนอก เก็บข้อมูลบนเว็บหรือใน Excel เดิมได้ แต่ยังไม่นำเข้า Excel อัตโนมัติ CSV ของแต่ละหมวดใช้หนึ่งหัวตารางและหนึ่งแถวต่อบันทึก รวมฉบับร่างด้วย ผู้ดูแลและเลขานุการที่ได้รับสิทธิ์ประเมินเป็นผู้บันทึกข้อมูลภาคสนามตามสิทธิ์เดิม</p>
  </div></details>`;
}

export function renderSroi(data, h) {
  return renderSroiWorkspace(data,h,renderSroiReport,guide);
}
export function renderSroiReport(data, h) {
  const settings = settingsOf(data), result = calculateSROI(data.outcomes || [], settings), expenses = sroiExpenseReference(data);
  const modeLabels = { monetized: 'รวมคำนวณ', qualitative: 'เชิงคุณภาพ · ยังไม่ตีราคา', excluded: 'ไม่นับ · มีเหตุผล' };
  const ratioFoot = result.incompleteCount ? `ยังขาดข้อมูล ${result.incompleteCount} ผลลัพธ์ที่รวมคำนวณ` : !result.discountValid ? 'กำหนดอัตราคิดลดก่อน (0 ได้เมื่อมีเหตุผล)' : !(result.investment > 0) ? 'รอต้นทุนรวมมากกว่า 0 และรายการต้นทุนที่ยังขาด' : !result.includedCount ? 'ยังไม่มีผลลัพธ์ที่ตีราคา' : 'มูลค่าปัจจุบันต่อเงินลงทุน 1 บาท';
  return `<section class="panel evaluation-boundary"><div class="evaluation-boundary-copy"><span class="evaluation-kicker">ขอบเขตการประเมิน · ${settings.analysisType === 'forecast' ? 'คาดการณ์' : 'ผลที่เกิดขึ้นจริง'}</span><h3>${h.esc(settings.boundary || 'เริ่มจากกำหนดขอบเขตและเก็บข้อมูล')}</h3><p>${h.esc(settings.period || 'ยังไม่ระบุช่วงเวลา')} · ${result.discountValid ? `คิดลด ${fmt(settings.discountRate)}% ต่อปี` : 'ยังไม่กำหนดอัตราคิดลด'}</p></div><button class="btn" data-action="edit" data-kind="assessmentSettings" data-id="assessment-settings">${h.icon('settings')}ตั้งค่าต้นทุน / ขอบเขต</button></section>
    <div class="evaluation-stats">
      ${h.stat(result.reportReady ? 'SROI · ทีมตรวจข้อมูลแล้ว' : 'SROI · ประมาณการยังไม่ยืนยัน', result.ratio === null ? '—' : `${fmt(result.ratio)}<small> : 1</small>`, ratioFoot, 'chart', true)}
      ${h.stat('มูลค่าปัจจุบัน · เฉพาะรายการครบ', result.net === null ? '—' : `฿${fmt(result.net)}`, `${result.completeCount}/${result.includedCount} ผลลัพธ์ที่ตีราคาคำนวณได้`, 'heart')}
      ${h.stat('ต้นทุนรวมที่ใช้', result.investment == null ? '—' : `฿${fmt(result.investment)}`, settings.investmentConfirmed ? 'ทีมยืนยันต้นทุนครบแล้ว' : 'ยังไม่ยืนยันความครบถ้วน', 'wallet')}
      ${h.stat('ตรวจข้อมูลครบตามเกณฑ์', `${result.reviewCount}<small> / ${result.rows.length}</small>`, `${result.qualitativeCount} เชิงคุณภาพ · ${result.excludedCount} ไม่นับ`, 'check')}
    </div>
    <section class="panel sroi-readiness"><strong>${result.reportReady ? 'พร้อมสรุปภายในทีม · ไม่ใช่การรับรองภายนอก' : 'เก็บต่อได้ ยังไม่ใช่ยอดสรุปที่ตรวจครบ'}</strong><details><summary>ดูสิ่งที่ยังต้องตรวจ (${result.settingsMissing.length + result.warnings.length})</summary>${result.settingsMissing.length ? `<p>${h.esc(result.settingsMissing.join(' · '))}</p>` : ''}${result.warnings.length ? `<ul>${result.warnings.map(warning => `<li>${h.esc(warning)}</li>`).join('')}</ul>` : ''}</details><details><summary>เทียบยอดใช้จ่ายในหน้างบประมาณ</summary><p>บันทึกการจ่ายที่ยังไม่ยกเลิก ${expenses.count} รายการ รวม ฿${fmt(expenses.amount)} เป็นเพียงยอดอ้างอิง ไม่ได้เติมเป็นต้นทุน SROI อัตโนมัติ ต้องตรวจขอบเขต บิลที่ขาด การคืนเงิน ของสนับสนุน และเวลาอาสาก่อน</p></details><button class="btn compact" data-sroi-action="export" data-value="outcomes">ส่งออกผลลัพธ์ CSV</button></section>
    <section class="panel evaluation-primary-panel"><div class="panel-head"><div><h2>ผลลัพธ์และสิ่งที่ยังต้องเก็บ</h2><small>เริ่มด้วยชื่อผลลัพธ์ได้ · เปิดแต่ละรายการเพื่อเติมข้อมูลภายหลัง</small></div>${h.addButton('outcomes', 'เพิ่มผลลัพธ์')}</div>
    ${result.rows.length ? `<div class="table-wrap"><table class="evaluation-table"><thead><tr><th>ผลลัพธ์ / ขอบเขต</th><th>มูลค่าปัจจุบัน</th><th>ขั้นถัดไป</th><th>แก้ไข</th></tr></thead><tbody>${result.rows.map(row => `<tr><td><strong>${h.esc(row.record.title)}</strong><small>${h.esc(row.record.referenceCode || 'ยังไม่มีรหัส')} · ${h.esc(row.record.stakeholder || 'ยังไม่ระบุกลุ่ม')}</small><span class="pill ${row.record.direction === 'negative' ? 'red' : 'gray'}">${h.esc(modeLabels[row.mode] || 'ตรวจรูปแบบ')}${row.included && row.record.direction === 'negative' ? ' · ผลด้านลบ' : ''}</span>${!row.included ? `<small>${h.esc(row.record.scopeReason || 'ยังไม่ระบุเหตุผล')}</small>` : `<small>${row.duration || '—'} ปี · ${h.esc(row.record.unit || 'ยังไม่ระบุหน่วย')}</small>`}</td><td class="evaluation-number">${row.presentValue === null ? '—' : `฿${fmt(row.presentValue)}`}<small>${!row.included ? 'ไม่อยู่ในตัวเลข SROI' : !row.complete ? `รอ ${row.missing.length} ข้อมูลคำนวณ` : !result.discountValid ? 'รออัตราคิดลด' : `สุทธิปีแรก ฿${fmt(row.net)}`}</small></td><td><span class="pill ${row.record.status === 'verified' && row.reviewReady ? 'green' : 'amber'}">${row.record.status === 'verified' && row.reviewReady ? 'ทีมตรวจข้อมูลแล้ว' : 'บันทึกฉบับร่าง / รอตรวจเพิ่ม'}</span><small>${h.esc(row.reviewMissing.length ? row.reviewMissing.join(' · ') : 'ข้อมูลครบสำหรับทีมตรวจ')}</small>${evidenceMarkup(row.record, h)}</td><td><button class="btn compact" data-action="edit" data-kind="outcomes" data-id="${h.esc(row.record.id)}">แก้ไข</button></td></tr>`).join('')}</tbody></table></div>` : `<div class="evaluation-empty"><h3>เริ่มจากสิ่งที่เปลี่ยนไป ไม่ใช่ตัวเลขที่ต้องให้ได้</h3><p>บันทึกผลลัพธ์ไว้ก่อน แล้วค่อยเติมจำนวน มูลค่า หลักฐาน และข้อจำกัด ระบบไม่เติมศูนย์แทนข้อมูลที่ยังไม่ทราบ</p>${h.addButton('outcomes', 'บันทึกผลลัพธ์แรก')}</div>`}</section>`;
}
function evidenceMarkup(record, h) {
  let link = '';
  try { const url = new URL(record.evidenceUrl); if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) link = `<a class="evaluation-evidence" href="${h.esc(url.href)}" target="_blank" rel="noopener">เปิดหลักฐาน</a>`; } catch {}
  return `${link}${!link && sroiHasText(record.evidenceUrl) ? '<small>ตรวจสอบลิงก์</small>' : ''}${record.evidenceReference ? `<small>หลักฐาน: ${h.esc(record.evidenceReference)}</small>` : !link ? '<small>รอหลักฐาน</small>' : ''}`;
}

export function sroiForm(kind, record, h) {
  const { field, select, departmentField } = h;
  const number = (name, label, extra = 'min="0" step="any"') => field(name, label, record[name], 'number', false, extra);
  const percentage = (name, label) => number(name, label, 'min="0" max="100" step="any"');
  const check = (name, label) => `<label class="sroi-check"><input type="checkbox" name="${name}" ${record[name] ? 'checked' : ''}> <span>${label}</span></label>`;
  if (kind === 'assessmentSettings') return `<div class="sroi-editor" data-sroi-kind="assessmentSettings"><p class="field-note">เก็บการตั้งค่าที่ยังไม่ครบได้ โดยยังไม่เลือกช่องยืนยัน ไม่ดึงงบประมาณที่วางแผนไว้มาเป็นต้นทุนจริงอัตโนมัติ</p><div class="form-grid">
    ${field('boundary', 'ขอบเขต: พื้นที่ กลุ่มคน และกิจกรรม', record.boundary, 'textarea', true)}
    ${field('period', 'ช่วงเวลาที่ประเมิน / รอบเก็บข้อมูล', record.period, 'text', true)}
    ${select('analysisType', 'ลักษณะการประเมิน', [['evaluative', 'ผลที่เกิดขึ้นจริง'], ['forecast', 'คาดการณ์อนาคต']], record.analysisType || 'evaluative')}
    ${select('investmentMode', 'วิธีรวมต้นทุน (เลือกอย่างใดอย่างหนึ่ง)', [['manual','ระบุยอดรวมเอง · รวมเงินสดและต้นทุนที่ไม่ใช่เงินสดแล้ว'],['itemized','รวมจากหมวดต้นทุน / แรงงานที่บันทึก']], record.investmentMode || 'manual')}
    <div data-sroi-manual-investment>${number('investment', 'ต้นทุนรวมที่ใช้เป็นตัวหาร (บาท)')}</div>
    <p class="field-note full" data-sroi-itemized-note hidden>ระบบรวมจากหมวดต้นทุน / แรงงาน ไม่บวกยอดที่ระบุเองซ้ำ ถ้ารายการใดไม่ทราบยอด จะยังไม่แสดงอัตรา SROI</p>
    ${field('investmentSource', 'รายละเอียดต้นทุนและแหล่งอ้างอิง', record.investmentSource, 'textarea', true, 'placeholder="เงินสด + สิ่งสนับสนุน + เวลาอาสา (ชั่วโมง × อัตราที่มีที่มา) ระบุสิ่งที่ยังขาด/ไม่รวม และอย่านับบิลซ้ำ"')}
    ${percentage('discountRate', 'อัตราคิดลดต่อปี (%) · 0 ได้ถ้ามีเหตุผล')}
    ${field('discountRationale', 'ที่มา / เหตุผลอัตราคิดลด', record.discountRationale, 'textarea', true, 'placeholder="ไม่กำหนดค่าให้เอง ระบุที่มาหรือเหตุผลหากใช้ 0%"')}
    </div>${check('investmentConfirmed', 'ทีมตรวจแล้วว่าต้นทุนครบในขอบเขต รวมรายการไม่มีเงินสดที่เกี่ยวข้อง และไม่ซ้ำ')}${check('scopeReviewed', 'ทีมตรวจการนับซ้ำ รวมผลด้านลบ และทบทวนเหตุผลของผลที่ไม่ตีราคา/ไม่นับแล้ว')}<div class="sroi-live" data-sroi-preview role="status"></div></div>`;
  if (kind !== 'outcomes') return null;
  return `<div class="sroi-editor" data-sroi-kind="outcomes"><p class="field-note">บันทึกฉบับร่างได้ตั้งแต่มีชื่อผลลัพธ์ ช่องอื่นค่อยเติมภายหลัง · ในเว็บใส่ 20 = 20% · ไม่ทราบให้เว้นว่าง ไม่ใช่ 0</p><div class="form-grid">
    ${field('title', 'การเปลี่ยนแปลงที่เกิดขึ้น', record.title, 'text', true, 'required maxlength="250" placeholder="เช่น นักเรียนอ่านโจทย์ได้ดีขึ้นตามเกณฑ์ที่วัด"')}
    ${field('referenceCode', 'รหัสผลลัพธ์ (ไม่บังคับ)', record.referenceCode, 'text', false, 'maxlength="100" placeholder="OUT001"')}
    ${select('status', 'สถานะการตรวจ', [['draft', 'ฉบับร่าง · ข้อมูลยังไม่ครบก็เก็บได้'], ['verified', 'ทีมตรวจข้อมูลแล้ว']], record.status || 'draft')}
    ${field('stakeholder', 'กลุ่มผู้มีส่วนได้ส่วนเสีย', record.stakeholder, 'text', true, 'placeholder="กลุ่มคนที่เปลี่ยนแปลง ไม่ใส่รายชื่อเด็ก"')}
    ${departmentField(record.department)}
    ${select('assessmentMode', 'การนำไปประเมิน', [['monetized', 'รวมคำนวณมูลค่า (ทยอยกรอกได้)'], ['qualitative', 'บันทึกเชิงคุณภาพ · ยังไม่ตีราคา'], ['excluded', 'ไม่นับในขอบเขตนี้ · ระบุเหตุผล']], record.assessmentMode || 'monetized')}
    ${field('indicator', 'เกณฑ์การเปลี่ยนแปลง / วิธีวัด', record.indicator, 'textarea', true, 'placeholder="เช่น คะแนนก่อน–หลังเพิ่มตามเกณฑ์เดียวกัน; รหัสแบบวัดและระยะติดตาม"')}
    </div><details class="sroi-form-details" data-sroi-monetary><summary>จำนวนและการตีมูลค่า · เปิดเมื่อพร้อมคำนวณ</summary><p class="field-note">ยังไม่มีราคา? บันทึกชื่อและหลักฐานไว้ก่อนได้ ไม่ต้องใส่ศูนย์ให้ครบช่อง</p><div class="form-grid">
    ${number('quantity', 'จำนวนที่เกิดผลลัพธ์จริง')}${field('unit', 'หน่วยผลลัพธ์', record.unit, 'text', false, 'placeholder="คน / จุด / ชั่วโมงที่ประหยัดได้"')}
    ${number('proxyValue', 'มูลค่าต่อหน่วยต่อปี (บาท)')}
    ${select('direction', 'ทิศทางผลกระทบ', [['positive', 'ด้านบวก'], ['negative', 'ด้านลบ · ระบบหักมูลค่าให้']], record.direction || 'positive')}
    ${field('proxySource', 'แหล่งมูลค่าแทน / ปี / วิธีเลือก', record.proxySource, 'textarea', true)}
    ${percentage('deadweight', 'ส่วนที่จะเกิดขึ้นเองแม้ไม่มีค่าย (%)')}${percentage('attribution', 'ส่วนที่เกิดจากผู้อื่น / โครงการอื่น (%)')}${percentage('displacement', 'ส่วนที่ไปแทนที่ผลลัพธ์อื่น (%)')}
    ${field('durationYears', 'ผลคงอยู่กี่ปี · ผลครั้งเดียวใช้ 1', record.durationYears === undefined ? 1 : record.durationYears, 'number', false, 'min="1" max="100" step="1"')}
    </div><div data-sroi-multiyear>${percentage('dropoff', 'ผลลดลงในปีถัดไปปีละ (%)')}</div><p class="field-note">ใส่จำนวนและมูลค่าเป็นบวกเสมอ เลือก “ด้านลบ” เมื่อต้องหักผลเสีย; หากอ้างอิงราคาเป็นยอดหลายปี ให้ปรับเป็นรายปีก่อน ไม่คูณจำนวนปีซ้ำ</p></details>
    <div data-sroi-reason>${field('scopeReason', 'เหตุผลที่ยังไม่ตีราคา / ไม่นับในขอบเขตนี้', record.scopeReason, 'textarea', true)}</div>
    <h3 class="sroi-section-title">หลักฐานและข้อจำกัด</h3><div class="form-grid">
    ${field('evidenceReference', 'เลขอ้างอิง / ชื่อไฟล์ / ผู้เก็บหลักฐาน', record.evidenceReference, 'textarea', true, 'placeholder="เช่น แบบวัด ACT001, กลุ่ม S001–S020, ก่อน–หลังรอบวันที่… ครูเก็บชื่อจริงแยก ไม่จำเป็นต้องมีลิงก์"')}
    ${field('evidenceUrl', 'ลิงก์หลักฐาน (ถ้ามี)', record.evidenceUrl, 'url', true, 'placeholder="https://…"')}
    ${field('notes', 'เหตุผลสัดส่วน อายุผล วิธีเก็บ และข้อจำกัด', record.notes, 'textarea', true, 'placeholder="ทำไมเลือกแต่ละ % และกี่ปี; ใครติดตามไม่ได้; ตรวจการนับซ้ำอย่างไร; 0 ต้องมีเหตุผล"')}
    </div><div class="sroi-live" data-sroi-preview role="status"></div><p class="field-note">การเลือก “ทีมตรวจข้อมูลแล้ว” ต้องมีข้อมูลและหลักฐานที่ตรวจย้อนกลับได้ แต่ไม่บังคับลิงก์หลักฐานครบหากมีเลขอ้างอิงแทน ไม่ใช่การรับรองภายนอก</p></div>`;
}

export function bindSroiEditor(form, kind, data) {
  if (!form || !['outcomes', 'assessmentSettings'].includes(kind)) return;
  const preview = form.querySelector('[data-sroi-preview]');
  if (!preview) return;
  const update = () => {
    const record = Object.fromEntries(new FormData(form));
    for (const input of form.querySelectorAll('input[type="number"]')) record[input.name] = input.value === '' ? null : Number(input.value);
    for (const input of form.querySelectorAll('input[type="checkbox"]')) record[input.name] = input.checked;
    if (kind === 'assessmentSettings') {
      record.fieldworkJson = settingsOf(data).fieldworkJson;
      const itemized=record.investmentMode==='itemized';
      form.querySelector('[data-sroi-manual-investment]').hidden=itemized;
      form.querySelector('[data-sroi-itemized-note]').hidden=!itemized;
      const result = calculateSROI(data.outcomes || [], record);
      preview.textContent = result.settingsMissing.length ? `ยังบันทึกฉบับร่างได้ · รอ: ${result.settingsMissing.join(' · ')}` : 'ตั้งค่าครบแล้ว · ยังต้องตรวจผลลัพธ์แต่ละรายการก่อนสรุป';
      if(itemized){const costs=costSummary(record);preview.textContent=`รวมต้นทุน ฿${fmt(costs.total)} · รอยอด ${costs.missing} รายการ · `+preview.textContent;}
      return;
    }
    const monetary = (record.assessmentMode || 'monetized') === 'monetized';
    const monetarySection = form.querySelector('[data-sroi-monetary]');
    // Never hide an invalid control: native validation must be able to focus it.
    monetarySection.hidden = !monetary && ![...monetarySection.querySelectorAll('input')].some(input => !input.validity.valid);
    form.querySelector('[data-sroi-reason]').hidden = monetary;
    form.querySelector('[data-sroi-multiyear]').hidden = !(Number(record.durationYears) > 1) && form.querySelector('[name="dropoff"]').validity.valid;
    const result = calculateOutcome(record, settingsOf(data).discountRate ?? null);
    preview.textContent = `${result.presentValue !== null ? `มูลค่าปัจจุบันประมาณ ฿${fmt(result.presentValue)} · ` : ''}${result.reviewMissing.length ? `บันทึกฉบับร่างได้ · ก่อนตรวจข้อมูลยังรอ: ${result.reviewMissing.join(' · ')}` : 'ข้อมูลครบสำหรับให้ทีมตรวจ'}${result.complete && result.presentValue === null ? ' · ตั้งอัตราคิดลดในหน้าขอบเขตเพื่อดูมูลค่าปัจจุบัน' : ''}`;
  };
  // Updates only this status, never rebuilds the form or resets its scroll/focus.
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.addEventListener('invalid',event=>{const details=event.target.closest('details');if(details)details.open=true;},true);
  update();
}
