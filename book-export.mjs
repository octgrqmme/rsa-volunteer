import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { proposalPhotoIds, proposalBudgetSummary } from './public/proposal.js';

const ROOT = dirname(fileURLToPath(import.meta.url));
const BUNDLED_PYTHON = join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3');
const MAX_PAYLOAD = 4_000_000;
const MAX_OUTPUT = 12 * 1024 * 1024;
const BUNDLED_SOFFICE = join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/override/soffice');

export function validateProposal(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('ข้อมูลเล่มโครงการต้องเป็นแบบฟอร์ม');
  if (payload.budget?.fundingMode==='split') {
    const issue=proposalBudgetSummary(payload.budget).fundingIssues[0];
    if(issue)throw new Error(issue);
  }
  const json = JSON.stringify(payload);
  if (Buffer.byteLength(json) > (Array.isArray(payload._rsaSignedSlots) ? MAX_PAYLOAD : 100_000)) throw new Error(Array.isArray(payload._rsaSignedSlots) ? 'ข้อมูลสร้างเล่มรวมลายเซ็นเกิน 4 MB' : 'แบบร่างมีขนาดเกิน 100 KB');
  if (!Array.isArray(payload.titleLines) || !payload.titleLines.some(x => typeof x === 'string' && x.trim())) throw new Error('กรุณาระบุชื่อโครงการก่อนสร้างเอกสาร');
  const visit = (value, depth = 0) => {
    if (depth > 12) throw new Error('โครงสร้างแบบร่างซ้อนกันมากเกินไป');
    if (typeof value === 'string' && /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(value)) throw new Error('แบบร่างมีอักขระที่ใช้ใน Word ไม่ได้');
    if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('ตัวเลขในแบบร่างไม่ถูกต้อง');
    if (Array.isArray(value)) { if (value.length > 500) throw new Error('รายการในแบบร่างมากเกินไป'); value.forEach(x => visit(x, depth + 1)); }
    else if (value && typeof value === 'object') for (const [key, item] of Object.entries(value)) {
      if (['__proto__', 'prototype', 'constructor'].includes(key)) throw new Error('ชื่อช่องข้อมูลไม่ถูกต้อง');
      if (key==='gapAfter' && (!Number.isInteger(Number(item)) || Number(item)<0 || Number(item)>20)) throw new Error('ระยะห่างตารางในแบบร่างต้องอยู่ระหว่าง 0 ถึง 20');
      visit(item, depth + 1);
    }
  };
  visit(payload);
  return json;
}

/** Generate using the user's SAMO Proposal Studio OOXML template. No files or credentials from its database are used. */
export async function generateProposal(payload, photoPaths = []) {
  const ids=proposalPhotoIds(payload);
  if(ids.length>30||!Array.isArray(photoPaths)||ids.length!==photoPaths.length||photoPaths.some(path=>typeof path!=='string'||!isAbsolute(path)||!(/\.(png|jpe?g)$/i).test(path)))throw new Error('ภาพประกอบเล่มโครงการต้องเป็น JPEG หรือ PNG');
  const trusted={...payload};
  delete trusted._rsaPhotoPaths;
  if(ids.length)trusted._rsaPhotoPaths=Object.fromEntries(ids.map((id,index)=>[id,photoPaths[index]]));
  return runGenerator('export.py', validateProposal(trusted));
}

function runGenerator(script, json, extraEnv = {}) {
  const python = process.env.RSA_DOCUMENT_PYTHON || BUNDLED_PYTHON;
  if (!isAbsolute(python) || !existsSync(python)) throw new Error('ไม่พบ Python สำหรับสร้าง Word กรุณาตั้ง RSA_DOCUMENT_PYTHON เป็นตำแหน่ง Python แบบเต็ม');
  return new Promise((resolve, reject) => {
    const child = spawn(python, ['-B', join(ROOT, 'lib/proposal-studio', script)], { cwd: ROOT, env: { ...process.env, ...extraEnv }, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let settled = false, outputSize = 0, errors = '';
    const chunks = [];
    const fail = message => { if (!settled) { settled = true; clearTimeout(timer); child.kill(); reject(new Error(message)); } };
    const timer = setTimeout(() => fail('สร้างเอกสารเกินเวลาที่กำหนด กรุณาตรวจแบบร่างและลองอีกครั้ง'), 20_000);
    child.on('error', () => fail('เริ่มตัวสร้างเอกสาร Word ไม่สำเร็จ'));
    child.stdin.on('error', () => fail('ส่งข้อมูลให้ตัวสร้างเอกสารไม่สำเร็จ'));
    child.stdout.on('data', chunk => { outputSize += chunk.length; if (outputSize > MAX_OUTPUT) fail('เอกสารที่สร้างมีขนาดเกินกำหนด'); else chunks.push(chunk); });
    child.stderr.on('data', chunk => { if (errors.length < 4000) errors += chunk.toString(); });
    child.on('close', code => {
      if (settled) return;
      settled = true; clearTimeout(timer);
      const result = Buffer.concat(chunks);
      if (code !== 0 || result.length < 100 || result.subarray(0, 2).toString() !== 'PK') reject(new Error(errors.includes('INVALID_PROPOSAL') ? 'โครงสร้างแบบร่างไม่ถูกต้อง กรุณาตรวจข้อมูลที่นำเข้า' : 'สร้าง Word ไม่สำเร็จ กรุณาตรวจข้อมูลในแบบฟอร์ม'));
      else resolve(result);
    });
    child.stdin.end(json);
  });
}

const sharedSummaryFields = ['titleLines', 'cover', 'advisors', 'rationale', 'sdgs', 'objectives', 'goal', 'kpis', 'participants', 'datePlace', 'signers', 'advisorSigners'];
export async function generateBook(book, payload, proposal = {}, photoPaths = []) {
  if (book === 'proposal') return generateProposal(payload,photoPaths);
  if (book !== 'summary') throw new Error('ไม่รู้จักชนิดเล่ม');
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('ข้อมูลเล่มสรุปไม่ถูกต้อง');
  const merged = { ...payload };
  if (!Array.isArray(photoPaths) || photoPaths.some(x => typeof x !== 'string' || !isAbsolute(x))) throw new Error('รายการภาพไม่ถูกต้อง');
  merged.photos = photoPaths;
  for (const field of sharedSummaryFields) {
    const value = proposal[field];
    if ((field === 'cover' || field === 'sdgs') && Object.hasOwn(payload, field)) continue;
    if (value !== undefined && value !== null && value !== '' && (!Array.isArray(value) || value.length > 0)) merged[field] = value;
  }
  if (payload.cover && proposal.cover) merged.cover = { ...proposal.cover, ...payload.cover };
  // The summary records what was practiced, not what was planned in the proposal.
  merged.sustainable = Array.isArray(payload.sustainableActual) ? payload.sustainableActual : Array(25).fill(false);
  if (proposal.budget?.categories?.length) {
    const plan = proposalBudgetSummary(proposal.budget);
    const requested = { ...payload.budgetRequested };
    requested.amount = String(plan.total);
    requested.source = plan.sources.length === 1 ? plan.sources[0].name : 'ตามแหล่งเงินในเล่มเสนอ';
    merged.budgetRequested = requested;
    merged.requestedBudgetRows = proposal.budget.categories.flatMap((category, index) => {
      const label = category.name || `หมวดที่ ${index + 1}`;
      if (proposal.budget.fundingMode === 'split') return (category.fundingAllocations || []).filter(row => row.source && Number.isFinite(Number(row.amount))).map(row => ({ source: row.source, label, amount: Number(row.amount) }));
      const source = proposal.budget.fundingMode === 'category' ? category.fundingSource : proposal.budget.sharedSource;
      return [{ source: source || 'ยังไม่ระบุแหล่งเงิน', label, amount: plan.categories[index].total }];
    });
  }
  if (!Array.isArray(merged.titleLines) || !merged.titleLines[0]) throw new Error('กรุณาบันทึกเล่มเสนอโครงการก่อนสร้างเล่มสรุป');
  const json = validateProposal(merged);
  return runGenerator('export_summary.py', json, { RSA_BOOK_PHOTO_DIR: photoPaths.length ? dirname(photoPaths[0]) : '' });
}

export async function convertDocxToPdf(docx) {
  const binary = process.env.RSA_DOCUMENT_SOFFICE || BUNDLED_SOFFICE;
  if (!isAbsolute(binary) || !existsSync(binary)) throw new Error('ไม่พบตัวแปลง PDF กรุณาตั้ง RSA_DOCUMENT_SOFFICE เป็นตำแหน่ง LibreOffice แบบเต็ม');
  const directory = await mkdtemp(join(tmpdir(), 'rsa-book-'));
  const input = join(directory, 'book.docx');
  const output = join(directory, 'book.pdf');
  try {
    await writeFile(input, docx);
    const fontDirs = [process.env.RSA_DOCUMENT_FONT_DIR, join(homedir(), 'Library/Fonts'), '/Library/Fonts', '/System/Library/Fonts', '/usr/share/fonts'].filter(path => path && existsSync(path));
    const fontConfig = join(directory, 'fonts.conf');
    const xml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    await writeFile(fontConfig, `<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig>${fontDirs.map(path => `<dir>${xml(path)}</dir>`).join('')}<cachedir>${xml(join(directory, 'font-cache'))}</cachedir></fontconfig>`);
    await new Promise((resolve, reject) => {
      const child = spawn(binary, ['-env:UserInstallation=file://' + join(directory, 'profile'), '--headless', '--convert-to', 'pdf:writer_pdf_Export', '--outdir', directory, input], { cwd: directory, env: { ...process.env, FONTCONFIG_FILE: fontConfig }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
      let errorText = '';
      const timer = setTimeout(() => { child.kill(); reject(new Error('สร้าง PDF เกินเวลาที่กำหนด')); }, 45000);
      child.stderr.on('data', chunk => { if (errorText.length < 2000) errorText += chunk.toString(); });
      child.on('error', () => { clearTimeout(timer); reject(new Error('เปิดตัวแปลง PDF ไม่สำเร็จ')); });
      child.on('close', code => { clearTimeout(timer); code === 0 ? resolve() : reject(new Error('แปลง PDF ไม่สำเร็จ ' + errorText.slice(0, 200))); });
    });
    const pdf = await readFile(output);
    if (pdf.length < 100 || pdf.subarray(0, 4).toString() !== '%PDF') throw new Error('ไฟล์ PDF ที่สร้างไม่ถูกต้อง');
    return pdf;
  } finally { await rm(directory, { recursive: true, force: true }); }
}

export async function parseBookImport(type, bytes = Buffer.alloc(0)) {
  if (!['budget', 'evaluation', 'evalproj', 'template-evaluation'].includes(type)) throw new Error('ชนิดไฟล์นำเข้าไม่ถูกต้อง');
  if (!Buffer.isBuffer(bytes) || bytes.length > 5*1024*1024) throw new Error('ไฟล์นำเข้าต้องไม่เกิน 5 MB');
  const python = process.env.RSA_DOCUMENT_PYTHON || BUNDLED_PYTHON;
  if (!isAbsolute(python) || !existsSync(python)) throw new Error('ไม่พบ Python สำหรับอ่านไฟล์');
  return new Promise((resolve,reject)=>{
    const child=spawn(python,['-B',join(ROOT,'lib/proposal-studio/import_book.py'),type],{cwd:ROOT,stdio:['pipe','pipe','pipe'],windowsHide:true});
    const chunks=[];let size=0,errorText='',settled=false;
    const timer=setTimeout(()=>{if(!settled){settled=true;child.kill();reject(new Error('อ่านไฟล์เกินเวลาที่กำหนด'));}},20000);
    child.on('error',()=>{if(!settled){settled=true;clearTimeout(timer);reject(new Error('เริ่มตัวอ่านไฟล์ไม่สำเร็จ'));}});
    child.stdout.on('data',chunk=>{size+=chunk.length;if(size>2*1024*1024){child.kill();return;}chunks.push(chunk);});
    child.stderr.on('data',chunk=>{if(errorText.length<2000)errorText+=chunk.toString();});
    child.on('close',code=>{if(settled)return;settled=true;clearTimeout(timer);if(code!==0||size>2*1024*1024){reject(new Error(errorText.trim().slice(0,300)||'อ่านไฟล์ไม่สำเร็จ'));return;}const output=Buffer.concat(chunks);if(type==='template-evaluation'){resolve(output);return;}try{resolve(JSON.parse(output.toString('utf8')));}catch{reject(new Error('ผลอ่านไฟล์ไม่ถูกต้อง'));}});
    child.stdin.end(bytes);
  });
}
