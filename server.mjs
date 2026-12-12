import http from 'node:http';
import { validateSroiRecord } from './public/sroi-model.js';
import { generateBook, convertDocxToPdf, parseBookImport } from './book-export.mjs';
import { defaultProposal, proposalPhotoIds } from './public/proposal.js';
import { mergeProjectDocument } from './public/project-document.js';
import { expenseEntries, expenseTotal } from './public/expense-ledger.js';
import { budgetBalances, validateBudgetTransfer } from './public/budget-transfers.js';
import { budgetCategory, budgetRenamePlan } from './public/finance.js';
import { latestApproval } from './public/approval-version.js';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID, createHash } from 'node:crypto';
import { readFileSync, writeFileSync, unlinkSync, mkdirSync, mkdtempSync, rmSync, realpathSync, statSync, existsSync } from 'node:fs';
import { dirname, resolve, extname, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const HOST = '127.0.0.1';
const ACTOR = 'ผู้ดูแลในเครื่อง';
const KINDS = ['tasks', 'departments', 'budget', 'materials', 'metrics', 'decisions', 'members', 'notes', 'outcomes', 'carbon', 'bookSections', 'assessmentSettings', 'bookDrafts', 'summaryDrafts'];
const SINGLETONS = { assessmentSettings: 'assessment-settings', bookDrafts: 'rsa-proposal', summaryDrafts: 'rsa-summary' };
const BODY_LIMIT = 512 * 1024;
const RESEARCH = new Set(['pinterest-ux-analysis.md', 'implementation-guide.md', 'cloud-activation.md']);
const DEPARTMENT_MERGES = [
  { id: 'rsa46-department-service', name: 'บำเพ็ญ', aliases: [], scope: 'งานบำเพ็ญประโยชน์และการพัฒนาพื้นที่ร่วมกับทีมที่เกี่ยวข้อง' },
];
const DEPARTMENT_RECORD_KINDS = ['tasks', 'budget', 'materials', 'metrics', 'members', 'notes', 'outcomes', 'carbon'];

class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new ApiError(status, message); };
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const normalizeUnit = (value) => value.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
const str = (max = 4000) => ({ type: 'string', max });
const num = { type: 'number' };
const signedNum = { type: 'number', min: -1e12 };
const percentage = { type: 'number', max: 100 };
const bool = { type: 'boolean' };
const date = { type: 'date' };
const url = { type: 'url' };
const oneOf = (...values) => ({ type: 'enum', values });
const department = { ...str(80), reference: 'departments' };
const schemas = {
  tasks: {
    title: str(300), status: oneOf('todo', 'progress', 'review', 'done', 'cancel'), priority: oneOf('high', 'medium', 'low'),
    department, phase: str(100), due: date, owner: str(200), blocked: bool,
    blocker: str(2000), dependency: { ...str(80), reference: 'tasks' }, extraDependenciesJson: str(4000), plan: oneOf('', 'A', 'B', 'Z'),
    planA: str(), planB: str(), planZ: str(), description: str(10000), archived: bool, confirmed: bool, evidenceUrl: url,
    planType: oneOf('task','idea','rotation'), start: date, end: date, startTime: str(5), endTime: str(5),
    groupCode: str(80), groupSize: {type:'number',max:1000}, stationName: str(200), rotationOrder: {type:'number',max:1000},
    supervisor: str(200), weatherSensitive: bool, rainPlan: str(5000), roadmapKey: str(80),
  },
  departments: { name: str(200), scope: str(4000), lead: str(200), confirmed: bool, archived: bool },
  budget: {
    title: str(300), department, category: str(200), subgroup: str(300), planned: num, actual: num,
    status: oneOf('วางแผน', 'รอตรวจสอบ', 'รออนุมัติ', 'อนุมัติแล้ว', 'จัดซื้อแล้ว', 'สั่งซื้อ/เบิกแล้ว', 'จ่ายแล้ว', 'ยกเลิก'),
    quantity: num, unit: str(80), unitPrice: num, notes: str(5000), actualDate: date, evidenceUrl: url, transactions: { type: 'transactions' },
  },
  materials: {
    title: str(300), department, required: num, received: num, used: num, returned: num, unit: str(80),
    status: oneOf('รอตรวจจำนวน', 'รอจัดหา', 'รอรับ', 'รับแล้ว', 'พร้อมใช้', 'กำลังใช้', 'ต้องคืน', 'คืนแล้ว', 'ขาด', 'ยกเลิก'),
    method: oneOf('รอยืนยัน', 'ซื้อ', 'ยืม', 'บริจาค', 'ของเดิม', 'สนับสนุน', 'มีอยู่แล้ว'), location: str(300), notes: str(5000),
  },
  metrics: {
    title: str(300), category: oneOf('KPI', 'SROI', 'Low Carbon'), department,
    baseline: signedNum, target: signedNum, actual: signedNum, unit: str(100),
    status: oneOf('เตรียมเครื่องมือ', 'พร้อมเก็บ', 'กำลังเก็บ', 'ครบแล้ว', 'ต้องติดตาม', 'กำลังเก็บข้อมูล', 'รอตรวจสอบ', 'ยืนยันแล้ว'), method: str(5000), evidenceUrl: url,
  },
  decisions: { title: str(300), description: str(10000), status: oneOf('open', 'resolved'), resolution: str(5000), owner: str(200), due: date },
  members: { name: str(200), email: { type: 'email' }, department, role: oneOf('owner', 'lead', 'member', 'finance', 'viewer') },
  notes: { title: str(300), date, department, scheduleActivity: str(1000), expected: str(5000), actual: str(5000), reason: str(5000), nextStep: str(5000), owner: str(200), due: date, sourceUrl: url, sourceReference: str(2000), type: oneOf('daily', 'final'), mood: oneOf('good', 'mixed', 'blocked'), linkedTaskId: { ...str(80), reference: 'tasks' }, relatedTaskId: { ...str(80), reference: 'tasks' } },
  outcomes: {
    title: str(300), stakeholder: str(500), quantity: num, proxyValue: num, proxySource: str(2000),
    deadweight: percentage, attribution: percentage, displacement: percentage, evidenceUrl: url,
    notes: str(5000), department, status: oneOf('draft', 'verified'),
    referenceCode: str(100), indicator: str(2000), unit: str(100), evidenceReference: str(3000),
    assessmentMode: oneOf('monetized', 'qualitative', 'excluded'), direction: oneOf('positive', 'negative'),
    scopeReason: str(3000), durationYears: num, dropoff: percentage,
  },
  carbon: {
    title: str(300), category: oneOf('travel', 'electricity', 'fuel', 'food', 'waste', 'materials'),
    amount: num, unit: str(100), factor: num, factorUnit: str(200), factorSource: str(2000), evidenceUrl: url,
    date, department, notes: str(5000), status: oneOf('draft', 'verified'),
  },
  bookSections: { title: str(300), order: { type: 'integer', min: 0, max: 100 }, content: str(20000), status: oneOf('draft', 'review', 'ready'), owner: str(200), sourceUrl: url, notes: str(5000) },
  assessmentSettings: { fieldworkJson: str(150000), investmentMode: oneOf('manual', 'itemized'), investment: num, investmentSource: str(2000), boundary: str(5000), period: str(300), discountRate: percentage, discountRationale: str(2000), analysisType: oneOf('evaluative', 'forecast'), investmentConfirmed: {type:'boolean'}, scopeReviewed: {type:'boolean'} },
  bookDrafts: { name: str(300), payloadJson: str(150000), sourceProject: oneOf('SAMO Proposal Studio') },
  summaryDrafts: { name: str(300), payloadJson: str(150000), sourceProject: oneOf('SAMO Proposal Studio') },
};
const defaults = {
  tasks: { title: '', status: 'todo', priority: 'medium', department: '', phase: '', due: '', owner: '', sourceOwner: '', blocked: false, blocker: '', dependency: '', extraDependenciesJson:'[]', plan: 'A', planA: '', planB: '', planZ: '', description: '', sourceUrl: '', archived: false, confirmed: false, evidenceUrl: '', planType:'task',start:'',end:'',startTime:'',endTime:'',groupCode:'',groupSize:null,stationName:'',rotationOrder:null,supervisor:'',weatherSensitive:false,rainPlan:'',roadmapKey:'' },
  departments: { name: '', scope: '', lead: '', confirmed: false, archived: false, sourceUrl: '' },
  budget: { title: '', department: '', category: '', subgroup: '', planned: null, actual: null, status: 'วางแผน', quantity: null, unit: '', unitPrice: null, actualDate: '', evidenceUrl: '', notes: '', transactions: [], sourceUrl: '' },
  materials: { title: '', department: '', required: null, received: null, used: null, returned: null, unit: '', status: 'รอตรวจจำนวน', method: 'รอยืนยัน', location: '', notes: '', sourceUrl: '' },
  metrics: { title: '', category: 'KPI', department: '', baseline: null, target: null, actual: null, unit: '', status: 'เตรียมเครื่องมือ', method: '', evidenceUrl: '' },
  decisions: { title: '', description: '', status: 'open', resolution: '', owner: '', due: '' },
  members: { name: '', email: '', department: '', role: 'member' },
  notes: { title: '', date: '', department: '', scheduleActivity: '', expected: '', actual: '', reason: '', nextStep: '', owner: '', due: '', sourceUrl: '', sourceReference: '', type: 'daily', mood: 'mixed', linkedTaskId: '', relatedTaskId:'' },
  outcomes: { title: '', stakeholder: '', quantity: null, proxyValue: null, proxySource: '', deadweight: null, attribution: null, displacement: null, evidenceUrl: '', notes: '', department: '', status: 'draft', referenceCode: '', indicator: '', unit: '', evidenceReference: '', assessmentMode: 'monetized', direction: 'positive', scopeReason: '', durationYears: 1, dropoff: null },
  carbon: { title: '', category: 'travel', amount: null, unit: '', factor: null, factorUnit: '', factorSource: '', evidenceUrl: '', date: '', department: '', notes: '', status: 'draft' },
  bookSections: { title: '', order: 0, content: '', status: 'draft', owner: '', sourceUrl: '', notes: '' },
  assessmentSettings: { fieldworkJson: '[]', investmentMode: 'manual', investment: null, investmentSource: '', boundary: '', period: '', discountRate: null, discountRationale: '', analysisType: 'evaluative', investmentConfirmed: false, scopeReviewed: false },
  bookDrafts: { name: 'เล่มโครงการ R-SA Sci 46', payloadJson: '{}', sourceProject: 'SAMO Proposal Studio' },
  summaryDrafts: { name: 'เล่มสรุปโครงการ R-SA Sci 46', payloadJson: '{}', sourceProject: 'SAMO Proposal Studio' },
};

const sourceId = (value) => String(value || '').split('/').at(-1).replaceAll('-', '');
function relation(value) {
  try { return sourceId(JSON.parse(value || '[]')[0]); } catch { return ''; }
}
function initialState(snapshot) {
  const make = (kind, item) => ({ ...defaults[kind], ...item, version: 1 });
  const tasks = (snapshot.tasks || []).map((row) => make('tasks', {
    id: sourceId(row.url), title: row.Name || '(ไม่มีชื่อ)',
    status: ({ 'Not started': 'todo', 'In progress': 'progress', 'Done': 'done', 'Cancelled': 'cancel' })[row.Status] || 'todo',
    priority: /High/i.test(row.Priority || '') ? 'high' : /Low/i.test(row.Priority || '') ? 'low' : 'medium',
    department: relation(row['ฝ่ายรับผิดชอบ']), phase: row['ช่วงงาน'] || '', due: row['date:Due Date:start']?.slice(0, 10) || '',
    sourceOwner: '',
    blocked: row['ติดปัญหา'] === '__YES__', dependency: relation(row['บล็อคโดย']), plan: row['แผนที่ใช้'] || '',
    blocker: row['Trigger เปลี่ยนแผน'] || '', archived: row.Archive === '__YES__', sourceUrl: row.url,
  }));
  const departments = (snapshot.departments || []).map((row) => make('departments', {
    id: sourceId(row.url), name: row['ชื่อฝ่าย'], scope: row['เป้าหมายและขอบเขต'] || '', sourceUrl: row.url,
  }));
  const budget = (snapshot.budget || []).map((row) => make('budget', {
    id: sourceId(row.id || row.url), title: row['รายการ'], department: relation(row['ฝ่าย']), category: row['หมวดงบประมาณ'] || '',
    planned: row['งบตั้งต้น'] ?? null, actual: row['ใช้จริง'] ?? null, status: row['สถานะ'] || 'วางแผน',
    quantity: row['ปริมาณ'] ?? null, unit: row['หน่วย'] || '', unitPrice: row['ราคาต่อหน่วย'] ?? null,
    notes: [row['หมายเหตุ'], row['วิธีคำนวณ']].filter(Boolean).join('\n'), sourceUrl: row.url,
  }));
  const materials = (snapshot.materials || []).map((row) => make('materials', {
    id: sourceId(row.url), title: row['รายการ'], department: relation(row['ฝ่าย']), required: row['ต้องการ'] ?? null,
    received: row['รับแล้ว'] ?? null, used: row['ใช้แล้ว'] ?? row['ใช้ไป'] ?? null, returned: row['คืนแล้ว'] ?? null,
    unit: row['หน่วย'] || '', status: row['สถานะ'] || 'รอตรวจจำนวน', method: row['วิธีได้มา'] || 'รอยืนยัน',
    location: row['จุดเก็บ'] || '', notes: row['หมายเหตุ'] || '', sourceUrl: row.url,
  }));
  const decisions = [];
  return { tasks, departments, budget, materials, metrics: [], decisions, members: [], notes: [], outcomes: [], carbon: [], bookSections: [], assessmentSettings: [], bookDrafts: [], summaryDrafts: [], comments: [], activity: [], meta: {
    mode: 'local-preview', capturedAt: snapshot.capturedAt || '2026-09-30', projectBudget: 0,
    projectStart: '2026-10-28', projectEnd: '2026-11-03', budgetSource: 'รายการงบหลักในเว็บ',
    documentRowBudget: 0, notionDates: '28 ต.ค.–3 พ.ย. 2569', documentDates: '28 ต.ค.–3 พ.ย. 2569',
    location: 'โรงเรียนบ้านดาหลำ · อ.ละงู จ.สตูล', participants: 0, projectUrl: snapshot.projectUrl || '',
    limitations: ['ตัวอย่างใช้งานในเครื่อง บันทึก SQLite และซิงก์เฉพาะแท็บที่เชื่อมกับเครื่องนี้ ยังไม่มีระบบบัญชีหรือสิทธิ์ผู้ใช้หลายคน', 'ฝ่าย ผู้รับผิดชอบ และกำหนดส่งรอให้สมาชิกเข้าระบบมากำหนด', 'จำนวนผู้เข้าร่วมในเล่มแนบเป็นเป้าหมาย ไม่ใช่บัญชีผู้ใช้ที่สมัครแล้ว'],
  } };
}

export function createStore(dbPath, snapshotPath = resolve(ROOT, 'data/notion-snapshot.json')) {
  if (dbPath !== ':memory:') mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; CREATE TABLE IF NOT EXISTS records (kind TEXT NOT NULL, id TEXT NOT NULL, version INTEGER NOT NULL, json TEXT NOT NULL, PRIMARY KEY(kind,id)); CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL); CREATE TABLE IF NOT EXISTS book_photos (id TEXT PRIMARY KEY, name TEXT NOT NULL, mime TEXT NOT NULL, path TEXT NOT NULL, created_at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS budget_transfers (id TEXT PRIMARY KEY, batch_id TEXT NOT NULL, source_id TEXT NOT NULL, target_id TEXT NOT NULL, amount REAL NOT NULL, reason TEXT NOT NULL, created_at TEXT NOT NULL);');
  const getRow = db.prepare('SELECT json FROM records WHERE kind = ? AND id = ?');
  const listRows = db.prepare('SELECT json FROM records WHERE kind = ? ORDER BY rowid');
  const putRow = db.prepare('INSERT INTO records(kind,id,version,json) VALUES(?,?,?,?)');
  const put = (kind, record) => putRow.run(kind, record.id, record.version, JSON.stringify(record));
  function atomic(fn) {
    db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); db.exec('COMMIT'); return result; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  if (!db.prepare('SELECT value FROM settings WHERE key = ?').get('meta')) {
    const seed = initialState(JSON.parse(readFileSync(snapshotPath, 'utf8')));
    atomic(() => {
      for (const kind of [...KINDS, 'comments', 'activity']) for (const record of seed[kind]) put(kind, record);
      db.prepare('INSERT INTO settings(key,value) VALUES(?,?)').run('meta', JSON.stringify(seed.meta));
    });
  }
  // Add new singleton records without reseeding or rewriting any existing project data.
  atomic(() => {
    for (const [kind, id] of Object.entries(SINGLETONS)) {
      if (!getRow.get(kind, id)) put(kind, { ...defaults[kind], id, version: 1 });
    }
  });
  if (!db.prepare('SELECT value FROM settings WHERE key = ?').get('book-canonical-2026-09-30')) atomic(() => {
    const row = getRow.get('bookDrafts', 'rsa-proposal');
    if (row) {
      const draft = JSON.parse(row.json);
      const storedPayload = JSON.parse(draft.payloadJson);
      const payload = Object.keys(storedPayload).length === 0 ? defaultProposal() : storedPayload;
      if (Array.isArray(payload.titleLines)) {
        if (!payload.titleLines[4] || payload.titleLines[4] === 'วันจัดกิจกรรมรอยืนยัน') payload.titleLines[4] = '28 ตุลาคม–3 พฤศจิกายน 2569';
        if (!payload.datePlace) payload.datePlace = '28 ตุลาคม–3 พฤศจิกายน 2569 ณ โรงเรียนบ้านดาหลำ อำเภอละงู จังหวัดสตูล';
        if (payload.schedule?.[0]?.title === 'รอยืนยันกำหนดการ') payload.schedule[0].title = '28 ตุลาคม–3 พฤศจิกายน 2569';
        payload._rsa = { ...payload._rsa, dateConfirmed: true, budgetSource: 'งบรายการหลักในเว็บ' };
        if (!payload.budget?.categories?.length) {
          const groups = new Map();
          for (const source of listRows.all('budget').map(x => JSON.parse(x.json)).filter(x => x.status !== 'ยกเลิก')) {
            const name = source.category || 'รายการทั่วไป';
            if (!groups.has(name)) groups.set(name, { name, type: 'items', rows: [] });
            groups.get(name).rows.push({ item: source.title, qty: source.quantity ?? '', unit: source.unit || '', unitPrice: source.unitPrice ?? '', total: source.planned ?? '' });
          }
          payload.budget = { ...payload.budget, categories: [...groups.values()] };
        }
        draft.payloadJson = JSON.stringify(payload);
        draft.version += 1;
        db.prepare('UPDATE records SET version = ?, json = ? WHERE kind = ? AND id = ?').run(draft.version, JSON.stringify(draft), 'bookDrafts', draft.id);
      }
    }
    db.prepare('INSERT INTO settings(key,value) VALUES(?,?)').run('book-canonical-2026-09-30', new Date().toISOString());
  });
  // One-time, additive import. Existing authored text and the entire budget
  // section are preserved byte-for-byte; the attached schedule stays on its original dates.
  if (!db.prepare('SELECT value FROM settings WHERE key = ?').get('document-content-2.2-complete')) atomic(() => {
    const source=JSON.parse(readFileSync(resolve(ROOT,'data/project-document-2.2.json'),'utf8'));
    const row=getRow.get('bookDrafts','rsa-proposal');
    if(row && source.activities){
      const draft=JSON.parse(row.json),original=JSON.parse(draft.payloadJson);
      const updated=mergeProjectDocument(Object.keys(original).length?original:defaultProposal(),source,{shiftDays:0});
      if(JSON.stringify(updated)!==draft.payloadJson){
        draft.payloadJson=JSON.stringify(updated);draft.version+=1;
        db.prepare('UPDATE records SET version = ?, json = ? WHERE kind = ? AND id = ?').run(draft.version,JSON.stringify(draft),'bookDrafts',draft.id);
      }
    }
    db.prepare('INSERT INTO settings(key,value) VALUES(?,?)').run('document-content-2.2-complete',new Date().toISOString());
  });
  if (!db.prepare('SELECT value FROM settings WHERE key = ?').get('source-label-cleanup-2026-10-01')) atomic(() => {
    for(const [kind,id] of [['decisions','decision-budget'],['decisions','decision-team']]){
      const row=getRow.get(kind,id);if(!row)continue;
      const record=JSON.parse(row.json);let changed=false;
      for(const field of ['description','resolution'])if(record[field]?.includes('Notion')){record[field]=record[field].replaceAll('จากรายการ Notion','จากรายการหลักในเว็บ').replaceAll('ฐานงบ Notion','ฐานงบหลัก').replaceAll('ใน Notion','ในข้อมูลตั้งต้น');changed=true;}
      if(changed){record.version++;db.prepare('UPDATE records SET version = ?, json = ? WHERE kind = ? AND id = ?').run(record.version,JSON.stringify(record),kind,id);}
    }
    db.prepare('INSERT INTO settings(key,value) VALUES(?,?)').run('source-label-cleanup-2026-10-01',new Date().toISOString());
  });
  if (!db.prepare('SELECT value FROM settings WHERE key = ?').get('departments-consolidated-2026-10-01')) atomic(() => {
    const update=db.prepare('UPDATE records SET version = ?, json = ? WHERE kind = ? AND id = ?');
    const aliases=new Map(DEPARTMENT_MERGES.flatMap(group=>group.aliases.map(id=>[id,group.id])));
    for(const group of DEPARTMENT_MERGES){
      const row=getRow.get('departments',group.id);
      const merged=group.aliases.map(id=>getRow.get('departments',id)).filter(Boolean).map(item=>JSON.parse(item.json));
      if(row){
        const record=JSON.parse(row.json);
        const oldScopes=[record,...merged].map(item=>item.scope?.trim()).filter(Boolean);
        const scope=[group.scope,...oldScopes.filter(value=>value!==group.scope)].join('\n');
        const leads=[record,...merged].map(item=>item.lead?.trim()).filter(Boolean);
        record.name=group.name;record.scope=scope;record.lead=record.lead||leads[0]||'';
        record.mergedFrom=[...(record.mergedFrom||[]),...merged.map(item=>({id:item.id,name:item.name,scope:item.scope,lead:item.lead,sourceUrl:item.sourceUrl}))];
        record.version++;
        update.run(record.version,JSON.stringify(record),'departments',record.id);
      }else put('departments',{...defaults.departments,id:group.id,name:group.name,scope:group.scope,version:1});
    }
    for(const kind of DEPARTMENT_RECORD_KINDS){
      for(const row of listRows.all(kind)){
        const record=JSON.parse(row.json),target=aliases.get(record.department);
        if(!target)continue;
        record.department=target;record.version++;
        update.run(record.version,JSON.stringify(record),kind,record.id);
      }
    }
    for(const [id,target] of aliases){
      const row=getRow.get('departments',id);if(!row)continue;
      const record=JSON.parse(row.json);record.archived=true;record.mergedInto=target;record.version++;
      update.run(record.version,JSON.stringify(record),'departments',id);
    }
    db.prepare('INSERT INTO settings(key,value) VALUES(?,?)').run('departments-consolidated-2026-10-01',new Date().toISOString());
  });
  const hydrate = (kind, row) => ({ ...defaults[kind], ...JSON.parse(row.json) });
  const get = (kind, id) => { const row = getRow.get(kind, id); return row ? hydrate(kind, row) : null; };
  const list = (kind) => listRows.all(kind).map((row) => hydrate(kind, row));
  function validate(kind, input, previous) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) fail(400, 'ข้อมูลต้องเป็น JSON object');
    const allowed = schemas[kind];
    for (const field of Object.keys(input)) {
      if (field === 'version' && previous) continue;
      if (!own(allowed, field)) fail(400, `ไม่อนุญาตให้แก้ไขช่อง ${field}`);
    }
    if (previous && (!Number.isSafeInteger(input.version) || input.version < 1)) fail(400, 'ต้องส่ง version ของข้อมูลที่กำลังแก้ไข');
    if (previous && input.version !== previous.version) fail(409, 'ข้อมูลถูกแก้ไขจากอีกแท็บแล้ว กรุณาโหลดข้อมูลล่าสุดก่อนบันทึกอีกครั้ง');
    const next = { ...defaults[kind], ...previous, ...input };
    for (const [field, rule] of Object.entries(allowed)) {
      const value = next[field];
      if (rule.type === 'number') {
        if (value !== null && (typeof value !== 'number' || !Number.isFinite(value) || value < (rule.min ?? 0) || value > (rule.max ?? 1e12))) fail(400, `${field} ต้องเป็นจำนวนตั้งแต่ ${rule.min ?? 0} ถึง ${rule.max ?? 1e12} หรือว่าง`);
      } else if (rule.type === 'transactions') {
        try{expenseTotal(input.transactions===undefined?next.transactions:input.transactions);}
        catch{fail(400,'รายการจ่ายไม่ถูกต้อง');}
        if(!Array.isArray(value)||value.length>100)fail(400,'รายการจ่ายไม่ถูกต้อง');
        const seen=new Set();
        for(const entry of value){
          if(!entry||typeof entry!=='object'||Array.isArray(entry)||typeof entry.id!=='string'||!entry.id||seen.has(entry.id)||typeof entry.amount!=='number'||!Number.isFinite(entry.amount)||entry.amount<=0||entry.amount>1e12)fail(400,'รายการจ่ายไม่ถูกต้อง');
          seen.add(entry.id);
          if(entry.voided!==undefined&&typeof entry.voided!=='boolean')fail(400,'สถานะรายการจ่ายไม่ถูกต้อง');
          if(typeof entry.date!=='string'||(entry.date&&!/^\d{4}-\d{2}-\d{2}$/.test(entry.date)))fail(400,'วันที่จ่ายไม่ถูกต้อง');
          for(const key of ['vendor','reference','note'])if(typeof entry[key]!=='string'||entry[key].length>500)fail(400,'รายละเอียดบิลไม่ถูกต้อง');
          if(!Array.isArray(entry.receiptIds)||entry.receiptIds.length>5||entry.receiptIds.some(id=>typeof id!=='string'||!db.prepare('SELECT id FROM book_photos WHERE id=?').get(id)))fail(400,'ไม่พบภาพบิล');
        }
      } else if (rule.type === 'integer') {
        if (!Number.isSafeInteger(value) || value < rule.min || value > rule.max) fail(400, `${field} ต้องเป็นจำนวนเต็มตั้งแต่ ${rule.min} ถึง ${rule.max}`);
      } else if (rule.type === 'boolean') {
        if (typeof value !== 'boolean') fail(400, `${field} ต้องเป็น true หรือ false`);
      } else {
        if (typeof value !== 'string' || value.length > (rule.max || 2000) || value.includes('\u0000')) fail(400, `ข้อมูล ${field} มีชนิดหรือความยาวไม่ถูกต้อง`);
        if (rule.type === 'enum' && !rule.values.includes(value)) fail(400, `ค่า ${field} ไม่อยู่ในตัวเลือกที่อนุญาต`);
        if (rule.type === 'date' && value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)) fail(400, `${field} ต้องเป็นวันที่จริงรูปแบบ YYYY-MM-DD`);
        if (rule.type === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) fail(400, 'รูปแบบอีเมลไม่ถูกต้อง');
        if (rule.type === 'url' && value) {
          let parsed; try { parsed = new URL(value); } catch { fail(400, `${field} ต้องเป็น URL ที่ถูกต้อง`); }
          if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) fail(400, `${field} ต้องเป็นลิงก์ http หรือ https ที่ไม่มีรหัสผ่าน`);
        }
        if (rule.reference && value && !get(rule.reference, value)) fail(400, `ไม่พบรายการที่อ้างอิงใน ${field}`);
        if (rule.reference === 'departments' && value && get('departments',value)?.archived) fail(400, 'ฝ่ายนี้พักใช้งานแล้ว กรุณาเลือกฝ่ายที่ใช้งานอยู่');
      }
    }
    if (kind !== 'assessmentSettings' && !(next.title ?? next.name)?.trim()) fail(400, 'กรุณาระบุชื่อรายการ');
    if(kind==='departments'){
      const normalized=next.name.trim().normalize('NFKC').toLocaleLowerCase('th-TH');
      if(!next.archived&&listRows.all('departments').some(row=>{const item=JSON.parse(row.json);return item.id!==previous?.id&&!item.archived&&item.name.trim().normalize('NFKC').toLocaleLowerCase('th-TH')===normalized;}))fail(409,'มีชื่อฝ่ายนี้อยู่แล้ว');
      if(next.archived&&!previous?.archived){
        if(!previous)fail(400,'ไม่สามารถสร้างฝ่ายที่พักใช้งาน');
        for(const referenceKind of DEPARTMENT_RECORD_KINDS)
          if(listRows.all(referenceKind).some(row=>JSON.parse(row.json).department===previous.id))fail(409,'ฝ่ายนี้ยังมีงาน งบ หรือข้อมูลอื่นผูกอยู่ กรุณาย้ายไปฝ่ายใหม่ก่อนพักใช้งาน');
      }
    }
    if (kind === 'tasks') {
      const parseExtra=task=>{let extra;try{extra=JSON.parse(task?.extraDependenciesJson||'[]');}catch{fail(400,'รายการงานก่อนหน้าเพิ่มเติมไม่ถูกต้อง');}if(!Array.isArray(extra)||extra.length>20||extra.some(id=>typeof id!=='string'||!id||id.length>80))fail(400,'รายการงานก่อนหน้าเพิ่มเติมไม่ถูกต้อง');return extra;};
      const dependencies=[next.dependency,...parseExtra(next)].filter(Boolean);
      if(new Set(dependencies).size!==dependencies.length)fail(400,'งานก่อนหน้าซ้ำกัน');
      for(const id of dependencies){
        if(previous&&id===previous.id)fail(400,'งานอ้างอิงตัวเองไม่ได้');
        if(!get('tasks',id))fail(400,'ไม่พบงานก่อนหน้า');
        const walk=(current,path)=>{if(path.has(current))fail(400,'ความเชื่อมโยงงานวนกลับเป็นวงกลม');const row=get('tasks',current);if(!row)return;const nextPath=new Set([...path,current]);for(const parent of [row.dependency,...parseExtra(row)].filter(Boolean))walk(parent,nextPath);};
        walk(id,new Set(previous?[previous.id]:[]));
      }
      const historicalArchivedCompletion = previous?.sourceUrl && previous?.archived && next.archived && previous?.status === 'done';
      if (next.status === 'done' && !historicalArchivedCompletion) {
        if (!next.evidenceUrl.trim()) fail(400, 'กรุณาแนบลิงก์หลักฐานก่อนปิดงาน');
        if (dependencies.some(id=>get('tasks',id)?.status!=='done')) fail(400, 'งานที่ต้องทำก่อนยังไม่เสร็จ');
      }
    }
    if(kind==='budget'&&previous?.status!=='ยกเลิก'&&next.status==='ยกเลิก'&&((previous?.transactions||[]).length||Number(previous?.actual||0)>0||previous?.actualDate||previous?.evidenceUrl))fail(400,'รายการนี้มีประวัติใช้จ่ายหรือบิล จึงลบจากงบไม่ได้');
    if(kind==='budget'&&next.transactions.length&&Math.abs(expenseTotal(next.transactions)-next.actual)>0.001)fail(400,'ยอดใช้จริงต้องตรงกับรายการจ่าย');
    if (kind === 'decisions' && next.status === 'resolved' && !next.resolution.trim()) fail(400, 'กรุณาระบุข้อสรุปก่อนปิดประเด็น');
    try { validateSroiRecord(kind, next); } catch (error) { fail(400, error.message); }
    if (kind === 'carbon' && next.status === 'verified') {
      if (next.amount === null || next.factor === null || !next.unit.trim() || !next.factorUnit.trim() || !next.factorSource.trim() || !next.evidenceUrl.trim()) fail(400, 'กรุณาระบุปริมาณ หน่วย ค่าและหน่วย emission factor แหล่งอ้างอิง และหลักฐานก่อนยืนยันรายการ');
      if (normalizeUnit(next.factorUnit) !== `kgco2e/${normalizeUnit(next.unit)}`) fail(400, 'หน่วย emission factor ต้องเป็น kgCO2e ต่อหน่วยกิจกรรมที่ระบุ');
    }
    if (kind === 'bookDrafts' || kind === 'summaryDrafts') {
      let payload; try { payload = JSON.parse(next.payloadJson); } catch { fail(400, 'payloadJson ต้องเป็น JSON ที่ถูกต้อง'); }
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) fail(400, 'ข้อมูลเล่มโครงการต้องเป็น JSON object');
    }
    if (kind === 'notes' && previous?.linkedTaskId && next.linkedTaskId !== previous.linkedTaskId) fail(409, 'บันทึกนี้เชื่อมกับงานติดตามแล้ว กรุณาปรับงานที่เชื่อมอยู่');
    return next;
  }
  function log(kind, record, previous, action) {
    const changes = {};
    for (const key of Object.keys(schemas[kind] || { taskId: true, text: true })) {
      if (!previous || previous[key] !== record[key]) changes[key] = { before: previous?.[key] ?? null, after: record[key] ?? null };
    }
    const entry = { id: randomUUID(), version: 1, time: new Date().toISOString(), action, title: record.title || record.name || 'ความคิดเห็น', kind, recordId: record.id, actor: ACTOR, changes };
    put('activity', entry);
  }
  return {
    db, get,
    state() {
      const records=Object.fromEntries([...KINDS, 'comments', 'activity'].map((kind) => [kind, list(kind)]));
      records.budgetTransfers=db.prepare('SELECT id,batch_id AS batchId,source_id AS sourceBudgetId,target_id AS targetBudgetId,amount,reason,created_at AS createdAt FROM budget_transfers ORDER BY created_at DESC').all();
      const meta=JSON.parse(db.prepare('SELECT value FROM settings WHERE key = ?').get('meta').value);
      meta.projectBudget=records.budget.filter(row=>row.status!=='ยกเลิก').reduce((sum,row)=>sum+(Number(row.planned)||0),0);
      meta.budgetSource='รายการงบหลักในเว็บ';
      return {...records,bookPhotos:db.prepare('SELECT id,name,mime,created_at AS createdAt FROM book_photos ORDER BY created_at DESC').all(),meta};
    },
    create(kind, input) {
      if (!KINDS.includes(kind)) fail(404, 'ไม่พบประเภทข้อมูล');
      if (SINGLETONS[kind]) fail(409, 'การตั้งค่านี้มีอยู่แล้ว กรุณาแก้ไขรายการเดิม');
      return atomic(() => {
        const record = { ...validate(kind, input), id: randomUUID(), version: 1 };
        put(kind, record); log(kind, record, null, 'สร้างรายการ'); return record;
      });
    },
    allocateBudget(input) {
      return atomic(() => {
        if(!input||typeof input!=='object'||!input.batchId||!input.targetId||db.prepare('SELECT 1 FROM budget_transfers WHERE batch_id=?').get(input.batchId))fail(409,'รายการถัวงบซ้ำหรือไม่ถูกต้อง');
        const existing=list('budget'),transfers=db.prepare('SELECT source_id AS sourceBudgetId,target_id AS targetBudgetId,amount FROM budget_transfers').all();
        let newItem=null;
        if(input.newItem){
          const title=String(input.newItem.title||'').trim(),category=String(input.newItem.category||'').trim();
          if(!title||title.length>300||!category||category.length>200||existing.some(row=>row.id===input.targetId))fail(400,'รายการใหม่ไม่ถูกต้อง');
          newItem={id:input.targetId,title,category,planned:0,actual:null,status:'วางแผน',notes:`รายการใหม่จากการถัวงบ: ${String(input.reason||'').trim()}`,version:1};
        }
        let transfer;try{transfer=validateBudgetTransfer(newItem?[...existing,newItem]:existing,transfers,input.targetId,input.sources,input.reason);}catch(error){fail(400,error.message);}
        if(newItem){put('budget',newItem);log('budget',newItem,null,'เพิ่มรายการใหม่จากการถัวงบ');}
        const insert=db.prepare('INSERT INTO budget_transfers(id,batch_id,source_id,target_id,amount,reason,created_at) VALUES(?,?,?,?,?,?,?)');
        const createdAt=new Date().toISOString();
        for(const source of transfer.sources)insert.run(randomUUID(),input.batchId,source.id,transfer.targetId,source.amount,transfer.reason,createdAt);
        return {count:transfer.sources.length,targetId:transfer.targetId};
      });
    },
    actionFromNote(id, input) {
      return atomic(() => {
        const previous = get('notes', id); if (!previous) fail(404, 'ไม่พบ AAR ที่ต้องการติดตาม');
        if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some((key) => !['version', 'title', 'owner', 'department', 'due'].includes(key))) fail(400, 'ข้อมูลสร้างงานจาก AAR มีช่องที่ไม่รองรับ');
        if (!Number.isSafeInteger(input.version) || input.version < 1) fail(400, 'ต้องส่ง version ของ AAR');
        if (input.version !== previous.version) fail(409, 'AAR ถูกแก้ไขแล้ว กรุณาโหลดข้อมูลล่าสุด');
        if (previous.linkedTaskId) fail(409, 'AAR นี้มีงานติดตามแล้ว');
        const task = { ...validate('tasks', {
          title: input.title,
          owner: input.owner ?? previous.owner,
          department: input.department ?? previous.department,
          due: input.due ?? previous.due,
          phase: previous.type === 'final' ? 'หลังค่าย' : 'ระหว่างค่าย',
          description: `ติดตามจาก AAR: ${previous.title}\n\nสิ่งที่จะปรับปรุง: ${previous.nextStep || 'ยังไม่ระบุ'}`,
        }), id: randomUUID(), version: 1, originNoteId: id };
        put('tasks', task);
        const note = { ...validate('notes', { version: input.version, linkedTaskId: task.id }, previous), version: previous.version + 1 };
        const result = db.prepare('UPDATE records SET version = ?, json = ? WHERE kind = ? AND id = ? AND version = ?').run(note.version, JSON.stringify(note), 'notes', id, previous.version);
        if (result.changes !== 1) fail(409, 'AAR ถูกแก้ไขแล้ว กรุณาโหลดข้อมูลล่าสุด');
        log('tasks', task, null, 'สร้างงานติดตามจาก AAR');
        log('notes', note, previous, 'เชื่อมงานติดตาม AAR');
        return { record: task, note };
      });
    },
    update(kind, id, input) {
      if (!KINDS.includes(kind)) fail(404, 'ไม่พบประเภทข้อมูล');
      return atomic(() => {
        const previous = get(kind, id); if (!previous) fail(404, 'ไม่พบรายการที่ต้องการแก้ไข');
        const record = { ...validate(kind, input, previous), id, version: previous.version + 1 };
        if(kind==='budget'&&db.prepare('SELECT 1 FROM budget_transfers WHERE source_id=? OR target_id=?').get(id,id)){
          if(record.status==='ยกเลิก')fail(409,'รายการนี้มีประวัติถัวงบ จึงยกเลิกไม่ได้');
          const balances=budgetBalances([...list('budget').filter(row=>row.id!==id),record],db.prepare('SELECT source_id AS sourceBudgetId,target_id AS targetBudgetId,amount FROM budget_transfers').all());
          if((balances.get(id)?.available||0)<0)fail(409,'ยอดใช้จริงเกินวงเงินหลังถัว กรุณาตรวจยอดอีกครั้ง');
        }
        const result = db.prepare('UPDATE records SET version = ?, json = ? WHERE kind = ? AND id = ? AND version = ?').run(record.version, JSON.stringify(record), kind, id, previous.version);
        if (result.changes !== 1) fail(409, 'ข้อมูลถูกแก้ไขแล้ว กรุณาโหลดข้อมูลล่าสุด');
        log(kind, record, previous, 'แก้ไขรายการ'); return record;
      });
    },
    renameBudgetCategory(input) {
      return atomic(() => {
        const rows=list('budget');
        let plan;try{plan=budgetRenamePlan({budget:rows},input?.oldName,input?.newName);}catch(error){fail(400,error.message);}
        const expected=input?.expected;
        if(!expected||typeof expected!=='object'||Array.isArray(expected)||Object.keys(expected).length!==plan.count)
          fail(409,'รายการงบเปลี่ยนไปแล้ว กรุณาโหลดข้อมูลล่าสุด');
        const selected=rows.filter(row=>budgetCategory(row.category)===plan.oldName);
        if(selected.some(row=>!own(expected,row.id)||expected[row.id]!==row.version))
          fail(409,'รายการงบเปลี่ยนไปแล้ว กรุณาโหลดข้อมูลล่าสุด');
        const update=db.prepare('UPDATE records SET version=?, json=? WHERE kind=? AND id=? AND version=?');
        for(const previous of selected){
          const record={...previous,category:plan.newName,version:previous.version+1};
          if(update.run(record.version,JSON.stringify(record),'budget',record.id,previous.version).changes!==1)
            fail(409,'รายการงบเปลี่ยนไปแล้ว กรุณาโหลดข้อมูลล่าสุด');
          log('budget',record,previous,'แก้ชื่อหมวดงบ');
        }
        return {count:selected.length};
      });
    },
    comment(input) {
      return atomic(() => {
        if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some((key) => !['taskId', 'text'].includes(key))) fail(400, 'ความคิดเห็นต้องมีเพียง taskId และ text');
        if (typeof input.taskId !== 'string' || !get('tasks', input.taskId)) fail(404, 'ไม่พบงานสำหรับความคิดเห็น');
        if (typeof input.text !== 'string' || !input.text.trim() || input.text.length > 5000 || input.text.includes('\u0000')) fail(400, 'ความคิดเห็นต้องมีความยาว 1–5,000 ตัวอักษร');
        const record = { id: randomUUID(), version: 1, taskId: input.taskId, text: input.text.trim(), time: new Date().toISOString(), actor: ACTOR };
        put('comments', record); log('comments', record, null, 'เพิ่มความคิดเห็น'); return record;
      });
    },
    addBookPhoto(bytes, mime, name) {
      if (!['image/jpeg','image/png','image/webp'].includes(mime) || bytes.length < 20 || bytes.length > 8*1024*1024) fail(400, 'ภาพต้องเป็น JPEG, PNG หรือ WebP และไม่เกิน 8 MB');
      const signature = mime === 'image/jpeg' ? bytes.subarray(0,3).equals(Buffer.from([0xff,0xd8,0xff])) : mime === 'image/png' ? bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : bytes.subarray(0,4).toString()==='RIFF' && bytes.subarray(8,12).toString()==='WEBP';
      if (!signature) fail(400, 'เนื้อหาไฟล์ไม่ตรงกับชนิดภาพ');
      const id=randomUUID(),dir=resolve(dbPath===':memory:'?ROOT:dirname(dbPath),'book-photos');
      mkdirSync(dir,{recursive:true});
      const path=resolve(dir,`${id}.${mime.split('/')[1]}`);
      const record={id,name:String(name||'ภาพกิจกรรม').slice(0,150),mime,createdAt:new Date().toISOString()};
      writeFileSync(path,bytes,{flag:'wx',mode:0o600});
      try{db.prepare('INSERT INTO book_photos(id,name,mime,path,created_at) VALUES(?,?,?,?,?)').run(id,record.name,mime,path,record.createdAt);}catch(error){unlinkSync(path);throw error;}
      return record;
    },
    bookPhotoPaths(ids) {
      if (!Array.isArray(ids) || ids.length>40 || ids.some(id=>typeof id!=='string')) fail(400,'รายการภาพไม่ถูกต้อง');
      return ids.map(id=>{const row=db.prepare('SELECT path FROM book_photos WHERE id = ?').get(id);if(!row||!existsSync(row.path))fail(400,'ไม่พบภาพที่เลือกในเล่มสรุป');return row.path;});
    },
    bookPhoto(id){
      const row=db.prepare('SELECT path,mime FROM book_photos WHERE id=?').get(id);
      if(!row||!existsSync(row.path))fail(404,'ไม่พบภาพ');
      return {bytes:readFileSync(row.path),mime:row.mime};
    },
    close() { db.close(); },
  };
}

function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}
function cloudConfig(){
  const file=resolve(ROOT,'runtime/cloud-config.json');
  if(!existsSync(file))fail(503,'ยังไม่ตั้งค่า Supabase');
  const config=JSON.parse(readFileSync(file,'utf8'));
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.url)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey))fail(503,'การตั้งค่า Supabase ไม่ถูกต้อง');
  return config;
}
async function cloudFetch(config,token,path,binary=false){
  const response=await fetch(config.url+path,{headers:{apikey:config.publishableKey,Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(15000)});
  if(!response.ok)fail(response.status===401?401:403,'ไม่มีสิทธิ์อ่านข้อมูลเล่มจาก Supabase');
  return binary?Buffer.from(await response.arrayBuffer()):response.json();
}
async function readJson(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) fail(415, 'กรุณาส่งข้อมูล application/json');
  if (Number(req.headers['content-length']) > BODY_LIMIT) fail(413, 'ข้อมูลใหญ่เกิน 512 KB');
  let size = 0; const chunks = [];
  for await (const chunk of req) { size += chunk.length; if (size > BODY_LIMIT) fail(413, 'ข้อมูลใหญ่เกิน 512 KB'); chunks.push(chunk); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { fail(400, 'อ่าน JSON ไม่สำเร็จ'); }
}
async function readImage(req) {
  if (Number(req.headers['content-length']) > 8*1024*1024) fail(413,'ภาพใหญ่เกิน 8 MB');
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>8*1024*1024)fail(413,'ภาพใหญ่เกิน 8 MB');chunks.push(chunk);}
  return Buffer.concat(chunks);
}
async function readImport(req) {
  if (Number(req.headers['content-length']) > 5*1024*1024) fail(413,'ไฟล์ใหญ่เกิน 5 MB');
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>5*1024*1024)fail(413,'ไฟล์ใหญ่เกิน 5 MB');chunks.push(chunk);}
  return Buffer.concat(chunks);
}
function csvCell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  // Spreadsheet formulas may begin after whitespace or a control character.
  if (/^[\s\u0000-\u001f]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
export function csvExport(kind, records) {
  const fields = {
    tasks: ['id', 'title', 'status', 'priority', 'department', 'phase', 'due', 'owner', 'blocked', 'blocker', 'dependency', 'plan', 'evidenceUrl', 'archived', 'confirmed', 'sourceUrl'],
    budget: ['id', 'title', 'department', 'category', 'subgroup', 'quantity', 'unit', 'unitPrice', 'planned', 'actual', 'actualDate', 'status', 'notes', 'evidenceUrl', 'sourceUrl'],
    materials: ['id', 'title', 'department', 'required', 'received', 'used', 'returned', 'unit', 'status', 'method', 'location', 'notes', 'sourceUrl'],
  }[kind];
  if (!fields) fail(400, 'ส่งออก CSV ได้เฉพาะ tasks, budget หรือ materials');
  return '\uFEFF' + [fields, ...records.map((record) => fields.map((field) => kind==='budget'&&field==='category'?budgetCategory(record[field]):record[field]))].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

export async function startServer({ dbPath = resolve(ROOT, 'runtime/rsa.sqlite'), snapshotPath, port = 4317, localPreview = false } = {}) {
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid local port');
  const store = createStore(dbPath, snapshotPath);
  const clients = new Set();
  const sockets = new Set();
  const publicDir = resolve(ROOT, 'public');
  const server = http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https://project.invalid wss://project.invalid https://api.open-meteo.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    try {
      const currentPort = server.address()?.port;
      const allowedHosts = new Set([`127.0.0.1:${currentPort}`, `localhost:${currentPort}`]);
      if (!allowedHosts.has(req.headers.host)) fail(403, 'เซิร์ฟเวอร์นี้รับเฉพาะการเชื่อมต่อจากเครื่องนี้');
      const requestUrl = new URL(req.url, `http://${req.headers.host}`);
      if (requestUrl.host !== req.headers.host || requestUrl.protocol !== 'http:') fail(403, 'ที่อยู่คำขอไม่ถูกต้อง');
      if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method)) {
        if (req.headers.origin !== `http://${req.headers.host}` || (req.headers['sec-fetch-site'] && !['same-origin', 'none'].includes(req.headers['sec-fetch-site']))) fail(403, 'อนุญาตให้บันทึกจากหน้าเว็บเดียวกันเท่านั้น');
      }
      let pathname; try { pathname = decodeURIComponent(requestUrl.pathname); } catch { fail(400, 'เส้นทางไม่ถูกต้อง'); }
      if (pathname.includes('\\') || pathname.includes('\u0000') || pathname.split('/').some((part) => part === '..' || part === '.')) fail(404, 'ไม่พบเส้นทาง');
      if (req.method === 'GET' && pathname === '/api/cloud-config') {
        const file=resolve(ROOT,'runtime/cloud-config.json');
        return json(res,200,!localPreview&&existsSync(file)?{enabled:true,...JSON.parse(readFileSync(file,'utf8'))}:{enabled:false});
      }
      if (req.method === 'GET' && pathname === '/api/state') return json(res, 200, store.state());
      if (req.method === 'GET' && pathname === '/api/project-document') return json(res,200,JSON.parse(readFileSync(resolve(ROOT,'data/project-document-2.2.json'),'utf8')));
      if (req.method === 'GET' && pathname === '/api/events') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-store', Connection: 'keep-alive' });
        res.write('event: connected\ndata: {}\n\n'); clients.add(res);
        const heartbeat = setInterval(() => res.write(': keepalive\n\n'), 20000); heartbeat.unref();
        res.on('close', () => { clearInterval(heartbeat); clients.delete(res); }); return;
      }
      if (req.method === 'GET' && pathname === '/api/export') {
        const kind = requestUrl.searchParams.get('kind'); const state = store.state();
        if (kind === 'all') {
          res.setHeader('Content-Disposition', 'attachment; filename="rsa-sci-46.json"'); return json(res, 200, state);
        }
        const content = csvExport(kind, state[kind] || []);
        res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="rsa-${kind}.csv"`, 'Cache-Control': 'no-store' }); return res.end(content);
      }
      if (req.method === 'POST' && pathname === '/api/book/cloud-export') {
        const token=(req.headers.authorization||'').match(/^Bearer ([A-Za-z0-9._-]{50,5000})$/)?.[1];
        if(!token)fail(401,'กรุณาเข้าสู่ระบบก่อนสร้างเล่ม');
        const input=await readJson(req);
        if(!input||Object.keys(input).some(key=>!['version','book','format'].includes(key))||!Number.isSafeInteger(input.version))fail(400,'คำขอสร้างเล่มไม่ถูกต้อง');
        const book=input.book,format=input.format;
        if(!['proposal','summary'].includes(book)||!['docx','pdf'].includes(format))fail(400,'ชนิดเล่มหรือรูปแบบไฟล์ไม่ถูกต้อง');
        const config=cloudConfig();
        const load=async(kind,id)=>{
          const query=`/rest/v1/rsa46_records?select=version,value&kind=eq.${kind}&id=eq.${id}`;
          const rows=await cloudFetch(config,token,query);
          if(rows.length!==1)fail(403,'ยังไม่มีสิทธิ์เข้าถึงเล่ม');
          return rows[0];
        };
        const proposalRow=await load('bookDrafts','rsa-proposal');
        const draft=book==='proposal'?proposalRow:await load('summaryDrafts','rsa-summary');
        if(input.version!==draft.version)fail(409,'แบบร่างเปลี่ยนไปแล้ว กรุณาโหลดข้อมูลล่าสุด');
        let temp=null;
        try{
          const proposal=JSON.parse(proposalRow.value.payloadJson),payload=JSON.parse(draft.value.payloadJson);
          delete payload._rsaSignedSlots;
          // Never accept signing data from the browser. Read approved snapshots
          // through the caller's JWT and bind each to this exact draft revision.
          const slots=await cloudFetch(config,token,`/rest/v1/rsa46_approval_slots?select=id,book_kind,slot_kind,position,signer_user_id,display_name,position_title&book_kind=eq.${book}&order=position.asc`)
            .catch(error=>{if(error.status===403)return [];throw error;});
          const digest=createHash('sha256').update(draft.value.payloadJson,'utf8').digest('hex');
          const approvalMeta=slots.length?await cloudFetch(config,token,`/rest/v1/rsa46_approvals?select=id,slot_id,book_kind,draft_version,draft_sha256,signer_user_id,display_name,position_title,approved_at,revoked_at&book_kind=eq.${book}&draft_version=lte.${draft.version}&revoked_at=is.null`):[];
          const selected=slots.map(slot=>latestApproval(approvalMeta,slot,draft.version,digest));
          const approvalIds=[...new Set(selected.filter(Boolean).map(item=>item.id))];
          const approvalImages=approvalIds.length?await cloudFetch(config,token,`/rest/v1/rsa46_approvals?select=id,signature_png&id=in.(${approvalIds.join(',')})&revoked_at=is.null`):[];
          const signatures=new Map(approvalImages.map(item=>[item.id,item.signature_png]));
          if(slots.length)payload._rsaSignedSlots=slots.map(slot=>{
            const approved=selected.find(item=>item?.slot_id===slot.id);
            return {kind:slot.slot_kind,position:slot.position,displayName:slot.display_name,positionTitle:slot.position_title,signaturePng:approved?signatures.get(approved.id)||'':'',approvedAt:approved?new Intl.DateTimeFormat('th-TH',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Bangkok'}).format(new Date(approved.approved_at))+' น.':'',signedVersion:approved?.draft_version||0,currentVersion:draft.version};
          });
          const paths=[];
          const photoIds=book==='proposal'?proposalPhotoIds(payload):(payload.photos||[]);
          if(photoIds.length){
            if(!Array.isArray(photoIds)||photoIds.length>(book==='summary'?40:30))fail(400,'รายการภาพไม่ถูกต้อง');
            temp=mkdtempSync(resolve(tmpdir(),'rsa46-book-'));
            for(const id of photoIds){
              if(!/^[a-f0-9-]{36}$/.test(id))fail(400,'รหัสภาพไม่ถูกต้อง');
              const rows=await cloudFetch(config,token,`/rest/v1/rsa46_photos?select=storage_path,mime&id=eq.${id}`);
              if(rows.length!==1||!/^image\/(jpeg|png|webp)$/.test(rows[0].mime)||!/^[a-zA-Z0-9/_-]+\.(jpg|jpeg|png|webp)$/.test(rows[0].storage_path))fail(400,'ไม่พบภาพใน Storage');
              const bytes=await cloudFetch(config,token,`/storage/v1/object/authenticated/rsa46-private/${rows[0].storage_path.split('/').map(encodeURIComponent).join('/')}`,true);
              if(bytes.length>8*1024*1024)fail(400,'ภาพใหญ่เกิน 8 MB');
              const path=resolve(temp,`${id}.${rows[0].mime.split('/')[1]}`);
              writeFileSync(path,bytes,{mode:0o600});paths.push(path);
            }
          }
          const docx=await generateBook(book,payload,proposal,paths);
          const output=format==='pdf'?await convertDocxToPdf(docx):docx;
          res.writeHead(200,{'Content-Type':format==='pdf'?'application/pdf':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','Content-Disposition':`attachment; filename="R-SA-Sci46-${book}-draft.${format}"`,'Cache-Control':'no-store'});
          return res.end(output);
        }finally{if(temp)rmSync(temp,{recursive:true,force:true});}
      }
      if (req.method === 'POST' && pathname === '/api/book/export') {
        const input = await readJson(req);
        if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !['version', 'book', 'format'].includes(key)) || !Number.isSafeInteger(input.version) || input.version < 1) fail(400, 'ข้อมูลส่งออกไม่ถูกต้อง');
        const book = input.book || 'proposal', format = input.format || 'docx';
        if (!['proposal','summary'].includes(book) || !['docx','pdf'].includes(format)) fail(400, 'ชนิดเล่มหรือรูปแบบไฟล์ไม่ถูกต้อง');
        const state = store.state();
        const draft = (book === 'summary' ? state.summaryDrafts : state.bookDrafts).find(row => row.id === (book === 'summary' ? 'rsa-summary' : 'rsa-proposal'));
        if (!draft || input.version !== draft.version) fail(409, 'แบบร่างถูกแก้ไขจากอีกแท็บ กรุณาบันทึกข้อมูลล่าสุดก่อนส่งออก');
        let output;
        try {
          const proposal = JSON.parse(state.bookDrafts.find(row => row.id === 'rsa-proposal').payloadJson);
          const payload = JSON.parse(draft.payloadJson);
          delete payload._rsaSignedSlots;
          const photoPaths = store.bookPhotoPaths(book === 'summary' ? payload.photos || [] : proposalPhotoIds(payload));
          const docx = await generateBook(book, payload, proposal, photoPaths);
          output = format === 'pdf' ? await convertDocxToPdf(docx) : docx;
        }
        catch (error) { fail(422, error.message); }
        res.writeHead(200, { 'Content-Type': format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'Content-Disposition': `attachment; filename="R-SA-Sci46-${book}-draft.${format}"`, 'Cache-Control': 'no-store' });
        return res.end(output);
      }
      if (req.method === 'POST' && pathname === '/api/book/photos') {
        const mime=(req.headers['content-type']||'').split(';')[0].toLowerCase();
        let name='ภาพกิจกรรม';try{name=decodeURIComponent(req.headers['x-file-name']||name);}catch{}
        const record=store.addBookPhoto(await readImage(req),mime,name);
        for(const client of clients)client.write(`event: change\ndata: ${JSON.stringify({kind:'bookPhotos',id:record.id})}\n\n`);
        return json(res,201,{record});
      }
      const photoMatch=pathname.match(/^\/api\/book\/photos\/([a-f0-9-]{36})$/i);
      if(req.method==='GET'&&photoMatch){const photo=store.bookPhoto(photoMatch[1]);res.writeHead(200,{'Content-Type':photo.mime,'Cache-Control':'private, no-store','Content-Disposition':'inline'});return res.end(photo.bytes);}
      if (req.method === 'GET' && pathname === '/api/book/evaluation-template') {
        const bytes=await parseBookImport('template-evaluation');
        res.writeHead(200,{'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','Content-Disposition':'attachment; filename="R-SA-Sci46-evaluation-template.xlsx"','Cache-Control':'no-store'});
        return res.end(bytes);
      }
      if (req.method === 'POST' && pathname === '/api/book/import') {
        const type=requestUrl.searchParams.get('type');
        if (!['budget','evaluation','evalproj'].includes(type)) fail(400,'ชนิดไฟล์นำเข้าไม่ถูกต้อง');
        const mime=(req.headers['content-type']||'').split(';')[0].toLowerCase();
        if (type==='evalproj' ? !['application/json','application/octet-stream'].includes(mime) : !['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/octet-stream'].includes(mime)) fail(415,'ชนิดไฟล์ไม่ถูกต้อง');
        let result;try{result=await parseBookImport(type,await readImport(req));}catch(error){fail(422,error.message);}
        return json(res,200,result);
      }
      const noteAction = pathname.match(/^\/api\/notes\/([a-zA-Z0-9_-]{1,80})\/action$/);
      if (req.method === 'POST' && noteAction) {
        const result = store.actionFromNote(noteAction[1], await readJson(req));
        for (const client of clients) client.write(`event: change\ndata: ${JSON.stringify({ kind: 'tasks', id: result.record.id, noteId: result.note.id })}\n\n`);
        return json(res, 201, result);
      }
      if (req.method === 'POST' && pathname === '/api/budget/categories/rename') {
        const result=store.renameBudgetCategory(await readJson(req));
        for (const client of clients) client.write(`event: change\ndata: ${JSON.stringify({kind:'budget'})}\n\n`);
        return json(res,200,result);
      }
      if (req.method === 'POST' && pathname === '/api/budget/allocate') {
        const result=store.allocateBudget(await readJson(req));
        for(const client of clients)client.write(`event: change\ndata: ${JSON.stringify({kind:'budget'})}\n\n`);
        return json(res,200,result);
      }
      const match = pathname.match(/^\/api\/records\/([a-zA-Z]+)(?:\/([a-zA-Z0-9_-]{1,80}))?$/);
      if (match && ((req.method === 'POST' && !match[2]) || (req.method === 'PATCH' && match[2]))) {
        const input = await readJson(req);
        const record = match[2] ? store.update(match[1], match[2], input) : store.create(match[1], input);
        for (const client of clients) client.write(`event: change\ndata: ${JSON.stringify({ kind: match[1], id: record.id })}\n\n`);
        return json(res, match[2] ? 200 : 201, { record });
      }
      if (req.method === 'POST' && pathname === '/api/comments') {
        const record = store.comment(await readJson(req));
        for (const client of clients) client.write(`event: change\ndata: ${JSON.stringify({ kind: 'comments', id: record.id })}\n\n`);
        return json(res, 201, { record });
      }
      if (pathname.startsWith('/api/')) fail(404, 'ไม่พบ API ที่ร้องขอ');
      if (req.method !== 'GET' && req.method !== 'HEAD') fail(405, 'เส้นทางนี้รับเฉพาะ GET');
      if (pathname.startsWith('/research/')) {
        const name = pathname.slice('/research/'.length);
        if (!RESEARCH.has(name)) fail(404, 'ไม่พบเอกสาร');
        const file = resolve(ROOT, 'docs', name); if (!existsSync(file)) fail(404, 'ไม่พบเอกสาร');
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(req.method === 'HEAD' ? undefined : readFileSync(file));
      }
      const candidate = resolve(publicDir, `.${pathname === '/' ? '/index.html' : pathname}`);
      let real; try { real = realpathSync(candidate); } catch { fail(404, 'ไม่พบหน้าเว็บ'); }
      if (!real.startsWith(realpathSync(publicDir) + sep) || !statSync(real).isFile()) fail(404, 'ไม่พบหน้าเว็บ');
      const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2' }[extname(real)];
      if (!mime) fail(404, 'ไม่พบหน้าเว็บ');
      res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-cache' }); res.end(req.method === 'HEAD' ? undefined : readFileSync(real));
    } catch (error) {
      if (!res.headersSent) json(res, error.status || 500, { error: error.status ? error.message : 'เกิดข้อผิดพลาดภายในระบบ กรุณาลองอีกครั้ง' });
      else res.end();
    }
  });
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  server.on('connection', (socket) => { sockets.add(socket); socket.on('close', () => sockets.delete(socket)); });
  try {
    await new Promise((resolveListen, reject) => { server.once('error', reject); server.listen(port, HOST, resolveListen); });
  } catch (error) { store.close(); throw error; }
  let closed = false;
  return { server, store, port: server.address().port, url: `http://${HOST}:${server.address().port}`, async close() {
    if (closed) return; closed = true;
    for (const client of clients) client.end();
    const stopped = new Promise((done) => server.close(done));
    for (const socket of sockets) socket.destroy();
    await stopped; store.close();
  } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const app = await startServer();
  console.log(`R-SA Sci 46 local preview: ${app.url}`);
  console.log(existsSync(resolve(ROOT, 'runtime/cloud-config.json'))
    ? 'โหมด Supabase Auth/PostgreSQL · เว็บยังเปิดเฉพาะเครื่องนี้ ไม่ใช่ลิงก์สำหรับทีม'
    : 'โหมด SQLite ในเครื่อง · ยังไม่มีบัญชีผู้ใช้หลายคน');
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => app.close().then(() => process.exit(0)));
}
