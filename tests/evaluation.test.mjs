import test from 'node:test';
import assert from 'node:assert/strict';
import { renderSroiReport } from '../public/sroi-ui.js';
import {
  calculateOutcome, calculateSROI, calculateCarbonRecord, calculateCarbon,
  factorUnitMatches, renderEvaluation, evaluationForm,
} from '../public/evaluation.js';

const outcome = (overrides = {}) => ({
  id: 'outcome-1', title: 'ผลลัพธ์การเรียนรู้', stakeholder: 'นักเรียน', quantity: 100,
  proxyValue: 20, proxySource: 'แบบสำรวจต้นทุน พ.ศ. 2569', deadweight: 10,
  attribution: 20, displacement: 0, status: 'draft', evidenceUrl: '', ...overrides,
});
const activity = (overrides = {}) => ({
  id: 'carbon-1', title: 'ไฟฟ้าที่ใช้จัดกิจกรรม', category: 'electricity', amount: 100,
  unit: 'kWh', factor: 0.5, factorUnit: 'kgCO2e/kWh', factorSource: 'ค่าทดสอบ ไม่ใช่ EF สำหรับใช้งานจริง',
  status: 'draft', evidenceUrl: '', ...overrides,
});
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const helpers = {
  esc,
  icon: name => `<svg data-icon="${esc(name)}"></svg>`,
  money: value => value == null ? '—' : String(value),
  num: value => value == null ? '—' : String(value),
  heading: (title, subtitle) => `<h1>${title}</h1><p>${subtitle}</p>`,
  stat: (label, value, foot) => `<article class="stat"><div>${label}</div><strong>${value}</strong><small>${foot}</small></article>`,
  addButton: (kind, label) => `<button data-action="new" data-kind="${kind}">${label}</button>`,
  field: (name, label, value, type = 'text', full = false, extra = '') => `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`,
  select: (name, label) => `<label>${label}<select name="${name}"></select></label>`,
  departmentField: () => '<select name="department"></select>',
  options: () => '',
};
const state = (overrides = {}) => ({
  departments: [], outcomes: [], carbon: [], metrics: [],
  assessmentSettings: [{ id: 'assessment-settings', investment: null, investmentSource: '', boundary: '', period: '' }],
  ...overrides,
});

test('SROI deducts contributions from others as well as deadweight and displacement', () => {
  const calculated = calculateOutcome(outcome({ displacement: 25 }));
  assert.equal(calculated.gross, 2000);
  assert.equal(calculated.net, 1080);
  assert.equal(calculated.complete, true);
  assert.equal(calculateSROI([outcome({ displacement: 25 })], { investment: 1000, discountRate: 0 }).ratio, 1.08);
});

test('SROI ratio is withheld until every included outcome is complete', () => {
  const calculated = calculateSROI([outcome(), outcome({ id: 'outcome-2', attribution: null })], { investment: 1000, discountRate: 0 });
  assert.equal(calculated.net, 1440);
  assert.equal(calculated.completeCount, 1);
  assert.equal(calculated.incompleteCount, 1);
  assert.equal(calculated.allComplete, false);
  assert.equal(calculated.ratio, null);
});

test('SROI unknowns never become zero and invalid percentages cannot be calculated', () => {
  for (const field of ['quantity', 'proxyValue', 'deadweight', 'attribution', 'displacement']) {
    const calculated = calculateOutcome(outcome({ [field]: null }));
    assert.equal(calculated.complete, false, field);
    assert.equal(calculated.net, null, field);
  }
  for (const value of [-1, 101, NaN, Infinity, '10']) {
    assert.equal(calculateOutcome(outcome({ attribution: value })).complete, false);
  }
  assert.equal(calculateOutcome(outcome({ proxySource: ' ' })).complete, false);
  assert.equal(calculateOutcome(outcome({ stakeholder: '' })).complete, false);
});

test('SROI accepts supported zero inputs but requires a positive investment denominator', () => {
  assert.equal(calculateOutcome(outcome({ quantity: 0 })).net, 0);
  assert.equal(calculateOutcome(outcome({ attribution: 100 })).net, 0);
  assert.equal(calculateOutcome(outcome({ deadweight: 0, attribution: 0, displacement: 0 })).net, 2000);
  for (const investment of [undefined, null, 0, -100, Infinity]) {
    assert.equal(calculateSROI([outcome()], { investment }).ratio, null);
  }
  assert.equal(calculateSROI([], { investment: 100 }).net, null);
  assert.equal(calculateSROI([], { investment: 100 }).ratio, null);
});

test('verification counters distinguish reviewed records from drafts', () => {
  const outcomes = [outcome(), outcome({ id: 'outcome-2', status: 'verified', evidenceUrl: 'https://example.com/outcome' })];
  const activities = [activity(), activity({ id: 'carbon-2', status: 'verified', evidenceUrl: 'https://example.com/receipt' })];
  assert.equal(calculateSROI(outcomes, { investment: 1000 }).verifiedCount, 1);
  assert.equal(calculateCarbon(activities).verifiedCount, 1);
});

test('carbon factors must be kgCO2e per the exact activity unit', () => {
  assert.equal(factorUnitMatches('kWh', 'kg CO₂e / kWh'), true);
  assert.equal(factorUnitMatches('คน·กม.', 'kgCO2e/คน·กม.'), true);
  for (const unit of ['gCO2e/kWh', 'tCO2e/kWh', 'kgCO2e/km', '', 'kgCO2e']) {
    assert.equal(factorUnitMatches('kWh', unit), false, unit);
    assert.equal(calculateCarbonRecord(activity({ factorUnit: unit })).complete, false, unit);
  }
});

test('carbon totals include only complete supported inputs and show omitted counts', () => {
  const calculated = calculateCarbon([
    activity(),
    activity({ id: 'carbon-2', amount: 50 }),
    activity({ id: 'carbon-3', factor: null }),
    activity({ id: 'carbon-4', factorUnit: 'kgCO2e/km' }),
  ]);
  assert.equal(calculated.total, 75);
  assert.equal(calculated.completeCount, 2);
  assert.equal(calculated.incompleteCount, 2);
  const electricity = calculated.categories.find(category => category.id === 'electricity');
  assert.equal(electricity.count, 4);
  assert.equal(electricity.completeCount, 2);
  assert.equal(electricity.emissions, 75);
});

test('carbon treats measured zero as zero and missing activity or source as unknown', () => {
  assert.equal(calculateCarbon([activity({ amount: 0 })]).total, 0);
  assert.equal(calculateCarbon([activity({ factor: 0 })]).total, 0);
  for (const overrides of [{ amount: null }, { factor: null }, { factorSource: ' ' }, { unit: '' }]) {
    const calculated = calculateCarbon([activity(overrides)]);
    assert.equal(calculated.total, null);
    assert.equal(calculated.completeCount, 0);
    assert.equal(calculated.incompleteCount, 1);
  }
  assert.equal(calculateCarbon([]).total, null);
});

test('all three empty views present actions and avoid invented results', () => {
  const views = { carbon: 'carbon', kpi: 'metrics' };
  for (const [view, kind] of Object.entries(views)) {
    const markup = renderEvaluation(state(), view, helpers);
    assert.match(markup, /evaluation-empty/);
    assert.match(markup, new RegExp(`data-action="new" data-kind="${kind}"`));
    assert.match(markup, new RegExp(`aria-pressed="true" data-action="evaluation-view" data-value="${view}"`));
    assert.doesNotMatch(markup, /NaN|Infinity|undefined/);
  }
  const landing = renderEvaluation(state(), 'sroi', helpers);
  assert.match(landing, /วันนี้มีข้อมูลอะไรเพิ่ม/);
  assert.match(landing, /data-sroi-action="new"/);
  assert.match(landing, /ส่งออก CSV/);
  assert.doesNotMatch(landing, /NaN|Infinity|undefined/);
  assert.match(renderSroiReport(state(), helpers), /<strong>—<\/strong>/);
  assert.match(renderEvaluation(state(), 'carbon', helpers), /<strong>—<\/strong>/);
  assert.match(renderEvaluation(state(), 'kpi', helpers), /เป้าหมายจากเอกสาร/);
});

test('evidence links are safe, records are escaped, and missing evidence stays visible', () => {
  const safe = renderSroiReport(state({ outcomes: [outcome({ evidenceUrl: 'https://example.com/evidence?a=1&b=2' })] }), helpers);
  assert.match(safe, /href="https:\/\/example.com\/evidence\?a=1&amp;b=2"/);
  assert.match(safe, /target="_blank" rel="noopener"/);
  const unsafe = renderSroiReport(state({ outcomes: [outcome({ title: '<script>alert(1)</script>', evidenceUrl: 'javascript:alert(1)' })] }), helpers);
  assert.doesNotMatch(unsafe, /<script>|href="javascript:/);
  assert.match(unsafe, /&lt;script&gt;/);
  assert.match(unsafe, /ตรวจสอบลิงก์/);
  assert.match(renderEvaluation(state({ carbon: [activity()] }), 'carbon', helpers), /รอหลักฐาน/);
});

test('forms preserve blank numeric inputs, percentage limits, and verification requirements', () => {
  const outcomeForm = evaluationForm('outcomes', {}, helpers);
  assert.match(outcomeForm, /name="quantity" type="number" value=""/);
  assert.match(outcomeForm, /name="attribution" type="number" value="" min="0" max="100"/);
  assert.match(outcomeForm, /ส่วนที่เกิดจากผู้อื่น/);
  assert.match(outcomeForm, /ลิงก์หลักฐานครบ/);
  const carbonForm = evaluationForm('carbon', {}, helpers);
  assert.match(carbonForm, /name="factor" type="number" value=""/);
  assert.match(carbonForm, /kgCO2e\/หน่วยกิจกรรม/);
  assert.match(carbonForm, /ลิงก์หลักฐานครบ/);
  const settingsForm = evaluationForm('assessmentSettings', {}, helpers);
  assert.match(settingsForm, /name="investment" type="number" value=""/);
  assert.equal(evaluationForm('tasks', {}, helpers), null);
});
