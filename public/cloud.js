// The publishable key identifies this browser app; the user's JWT and RLS
// decide what it may read or write. No service-role credential is used here.
import { expenseTotal } from './expense-ledger.js';
import { validateSroiRecord } from './sroi-model.js';
import { budgetBalances } from './budget-transfers.js';
import { memberRosterUpdate } from './member-roster.js';
import { createReadCache } from './load-coordinator.js';
import { latestApproval } from './approval-version.js';
const STORAGE_KEY='rsa46-auth-session';
const REMEMBER_KEY='rsa46-remember-device';
const RECORD_KINDS=['tasks','departments','budget','materials','metrics','decisions','notes','outcomes','carbon','bookSections','assessmentSettings','bookDrafts','summaryDrafts','comments','activity'];
let config=null;
let session=null;
let realtime=null;
let heartbeat=null;
let reconnect=null;
let stopped=false;
let pendingTimer=null;
let receiptReviewAvailable=false;
const reads=createReadCache();
let tokenRefresh=null,recordSnapshot=null,recordsDirty=true,recordsRevision=0,recordsReset=0;
const readScope=()=>`${session?.user?.id||''}:${session?.role||''}`;
function invalidateReads(table){
  reads.invalidate(table);
  if(!table||table==='rsa46_members'){recordSnapshot=null;recordsDirty=true;recordsRevision++;recordsReset++;}
  else if(table==='rsa46_records'){recordsDirty=true;recordsRevision++;}
}
function invalidatePath(path){
  const table=path.match(/^\/rest\/v1\/(rsa46_[a-z_]+)/)?.[1];
  if(table)invalidateReads(table);else if(path.startsWith('/rest/v1/rpc/'))invalidateReads();
}

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function errorText(body){
  const message=body?.msg||body?.message||body?.error_description||body?.error||'เชื่อมต่อ Supabase ไม่สำเร็จ';
  if(/email rate limit exceeded/i.test(message)||body?.error_code==='over_email_send_rate_limit')
    return 'Supabase ส่งอีเมลถึงขีดจำกัดแล้ว (ขณะนี้ 2 ฉบับต่อชั่วโมง) กรุณารอให้โควตาคลายก่อนส่งใหม่ อย่ากดซ้ำ';
  return message;
}
const roleNames={owner:'เจ้าของระบบ',lead:'ผู้รับผิดชอบโครงการ',secretary:'เลขานุการ',member:'สมาชิก',viewer:'ผู้สังเกตการณ์',advisor:'อาจารย์ที่ปรึกษา'};
function saveSession(value){
  if(!value||session?.user?.id!==value.user?.id||session?.role!==value.role)invalidateReads();
  session=value;
  if(!value){sessionStorage.removeItem(STORAGE_KEY);localStorage.removeItem(STORAGE_KEY);return;}
  if(localStorage.getItem(REMEMBER_KEY)!=='no'){
    sessionStorage.removeItem(STORAGE_KEY);localStorage.setItem(STORAGE_KEY,JSON.stringify(value));
  }else{
    localStorage.removeItem(STORAGE_KEY);sessionStorage.setItem(STORAGE_KEY,JSON.stringify(value));
  }
}
if(typeof window!=='undefined')window.addEventListener('storage',event=>{
  if(event.key!==STORAGE_KEY)return;
  if(event.newValue){try{session=JSON.parse(event.newValue);}catch{}}
  else if(!sessionStorage.getItem(STORAGE_KEY)){session=null;stopRealtime();location.reload();}
});
function headers(auth=true,extra={}){
  return {'apikey':config.publishableKey,...(auth&&session?.access_token?{'Authorization':`Bearer ${session.access_token}`}:{}),...extra};
}
async function request(path,{method='GET',body,auth=true,extraHeaders={}}={}){
  let response;
  try{
    response=await fetch(config.url+path,{method,headers:headers(auth,{...(body!==undefined?{'Content-Type':'application/json'}:{}),...extraHeaders}),body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(20000)});
  }catch(error){
    throw new Error(error.name==='TimeoutError'?'ฐานข้อมูลตอบช้าเกิน 20 วินาที กรุณาลองอีกครั้ง':'เชื่อมต่อฐานข้อมูลไม่สำเร็จ กรุณาตรวจการเชื่อมต่อแล้วลองใหม่');
  }
  const raw=await response.text();
  let result;try{result=raw?JSON.parse(raw):null;}catch{result={message:raw.slice(0,300)};}
  if(!response.ok){if(response.status===409)invalidatePath(path);const error=new Error(errorText(result));error.status=response.status;throw error;}
  const readRpc=/^\/rest\/v1\/rpc\/(rsa46_join|rsa46_advisor_budget|rsa46_member_project_overview)(?:\?|$)/.test(path);
  if(method!=='GET'&&!readRpc)invalidatePath(path);
  return result;
}
async function refreshToken(){
  if(tokenRefresh)return tokenRefresh;
  if(!session?.refresh_token)throw new Error('กรุณาเข้าสู่ระบบอีกครั้ง');
  const previous=session;
  tokenRefresh=(async()=>{
    const fresh=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',auth:false,body:{refresh_token:previous.refresh_token}});
    if(session?.user?.id!==previous.user?.id)throw new Error('บัญชีเปลี่ยนระหว่างต่ออายุ กรุณาเข้าสู่ระบบใหม่');
    saveSession(renewedSession(session,fresh));return session;
  })();
  try{return await tokenRefresh;}finally{tokenRefresh=null;}
}
export function renewedSession(previous,fresh,now=Math.floor(Date.now()/1000)){
  if(previous.user?.id&&fresh.user?.id&&previous.user.id!==fresh.user.id)throw new Error('บัญชีที่ต่ออายุไม่ตรงกับบัญชีเดิม กรุณาเข้าสู่ระบบใหม่');
  return {...previous,...fresh,role:previous.role,expires_at:now+(fresh.expires_in||3600)};
}
async function ensureToken(){
  if(!session)throw new Error('กรุณาเข้าสู่ระบบ');
  if((session.expires_at||0)-60<Math.floor(Date.now()/1000))await refreshToken();
  return session.access_token;
}
async function join(){
  await ensureToken();
  const role=await request('/rest/v1/rpc/rsa46_join',{method:'POST',body:{}});
  const user=await request('/auth/v1/user');
  session={...session,user,role:roleNames[role]?role:null};saveSession(session);
  return session.role;
}
function passwordLoginMarkup(message=''){
  return `<div class="boot cloud-login"><span class="brand-mark">r.</span><div class="eyebrow">R-SA SCI 46 · TEAM ACCESS</div><h1>เข้าสู่พื้นที่ทำงานทีมค่าย</h1><p>ใช้บัญชีที่สมัครและได้รับอนุมัติจากเจ้าของระบบ</p><form id="password-login-form"><label>อีเมล<input type="email" name="email" required autocomplete="email" placeholder="name@example.com"></label><label>รหัสผ่าน<input type="password" name="password" required autocomplete="current-password"></label><label class="remember-device"><input type="checkbox" name="remember" ${rememberDevice()?'checked':''}> จำการเข้าสู่ระบบบนอุปกรณ์นี้</label><button class="btn primary" type="submit">เข้าสู่ระบบ</button><button class="btn ghost" type="button" id="show-signup">สมัครและส่งคำขอ</button><button class="btn ghost" type="button" id="show-magic-login">บัญชีเดิมที่ยังไม่มีรหัสผ่าน</button></form><form id="password-signup-form" hidden><label>ชื่อที่ใช้ในทีม<input name="full_name" required minlength="2" maxlength="100" autocomplete="name"></label><label>อีเมล<input type="email" name="email" required autocomplete="email"></label><label>ตั้งรหัสผ่าน<input type="password" name="password" required minlength="10" autocomplete="new-password"></label><label>ยืนยันรหัสผ่าน<input type="password" name="confirm_password" required minlength="10" autocomplete="new-password"></label><p class="field-note">รหัสผ่านเป็นของคุณเอง เจ้าของระบบจะไม่เห็นรหัสผ่าน · หลังสมัครต้องรอการอนุมัติก่อนเข้าข้อมูลงาน</p><button class="btn primary" type="submit">สมัครและส่งคำขอ</button><button class="btn ghost" type="button" id="show-password-login">กลับไปเข้าสู่ระบบ</button></form><p class="form-error" id="cloud-error" role="alert">${esc(message)}</p><small>เฉพาะสมาชิกทีมที่เจ้าของระบบรู้จักและอนุมัติ</small></div>`;
}
async function showPending(){
  clearInterval(pendingTimer);
  const user=session?.user;
  if(!user){showLogin('กรุณาเข้าสู่ระบบอีกครั้ง');return;}
  let requestRow;
  try{requestRow=(await request(`/rest/v1/rsa46_access_requests?select=display_name,status,requested_at&user_id=eq.${encodeURIComponent(user.id)}`))[0];}
  catch(error){showLogin(error.message);return;}
  const status=requestRow?.status||'missing';
  const copy=status==='rejected'?'คำขอนี้ยังไม่ได้รับอนุมัติ กรุณาติดต่อเจ้าของระบบโดยตรง':status==='pending'?'ส่งคำขอแล้ว รอเจ้าของระบบตรวจและอนุมัติ':'กรอกชื่อเพื่อส่งคำขอเข้าร่วมทีม';
  document.querySelector('#app').innerHTML=`<div class="boot cloud-login"><span class="brand-mark">r.</span><div class="eyebrow">R-SA SCI 46 · ACCESS REQUEST</div><h1>${status==='pending'?'รอการอนุมัติ':status==='rejected'?'ยังไม่อนุมัติ':'ส่งคำขอเข้าร่วมทีม'}</h1><p>${copy}</p><div class="panel-body"><strong>${esc(requestRow?.display_name||user.user_metadata?.full_name||'')}</strong><p>${esc(user.email)}</p></div>${status==='missing'?`<form id="pending-request-form"><label>ชื่อที่ใช้ในทีม<input name="full_name" required minlength="2" maxlength="100" value="${esc(user.user_metadata?.full_name||'')}"></label><button class="btn primary" type="submit">ส่งคำขอ</button></form>`:''}<button class="btn secondary" id="pending-check" type="button">ตรวจสถานะอีกครั้ง</button><button class="btn ghost" id="pending-logout" type="button">ออกจากระบบ</button><p class="form-error" id="cloud-error" role="alert"></p><small>ระหว่างรอจะยังไม่เห็นข้อมูลโครงการ</small></div>`;
  document.querySelector('#pending-check').addEventListener('click',async()=>{try{if(await join()){clearInterval(pendingTimer);document.dispatchEvent(new CustomEvent('rsa46-authenticated'));}else await showPending();}catch(error){document.querySelector('#cloud-error').textContent=error.message;}});
  document.querySelector('#pending-logout').addEventListener('click',logout);
  document.querySelector('#pending-request-form')?.addEventListener('submit',async event=>{event.preventDefault();const button=event.target.querySelector('button');button.disabled=true;try{await request('/rest/v1/rpc/rsa46_request_access',{method:'POST',body:{p_name:new FormData(event.target).get('full_name')}});await showPending();}catch(error){document.querySelector('#cloud-error').textContent=error.message;button.disabled=false;}});
  if(status==='pending')pendingTimer=setInterval(async()=>{try{if(await join()){clearInterval(pendingTimer);document.dispatchEvent(new CustomEvent('rsa46-authenticated'));}}catch{}},20000);
}
function showPasswordLogin(message=''){
  clearInterval(pendingTimer);
  document.querySelector('#app').innerHTML=passwordLoginMarkup(message);
  const login=document.querySelector('#password-login-form'),signup=document.querySelector('#password-signup-form'),error=document.querySelector('#cloud-error');
  document.querySelector('#show-signup').addEventListener('click',()=>{login.hidden=true;signup.hidden=false;error.textContent='';});
  document.querySelector('#show-password-login').addEventListener('click',()=>{signup.hidden=true;login.hidden=false;error.textContent='';});
  document.querySelector('#show-magic-login').addEventListener('click',()=>showMagicLogin());
  login.addEventListener('submit',async event=>{
    event.preventDefault();error.textContent='';const values=new FormData(login),button=login.querySelector('[type=submit]');button.disabled=true;
    try{
      const result=await request('/auth/v1/token?grant_type=password',{method:'POST',auth:false,body:{email:String(values.get('email')).trim().toLowerCase(),password:String(values.get('password'))}});
      localStorage.setItem(REMEMBER_KEY,values.get('remember')?'yes':'no');
      saveSession({...result,expires_at:Math.floor(Date.now()/1000)+(result.expires_in||3600)});
      if(await join())document.dispatchEvent(new CustomEvent('rsa46-authenticated'));
      else await showPending();
    }catch(failure){error.textContent=failure.message;saveSession(null);button.disabled=false;}
  });
  signup.addEventListener('submit',async event=>{
    event.preventDefault();error.textContent='';const values=new FormData(signup),button=signup.querySelector('[type=submit]');button.disabled=true;
    const password=String(values.get('password')),name=String(values.get('full_name')).trim();
    if(password!==values.get('confirm_password')){error.textContent='รหัสผ่านทั้งสองช่องไม่ตรงกัน';button.disabled=false;return;}
    try{
      const result=await request('/auth/v1/signup',{method:'POST',auth:false,body:{email:String(values.get('email')).trim().toLowerCase(),password,data:{full_name:name}}});
      if(!result?.access_token||!result?.refresh_token)throw new Error('ระบบยังไม่ได้เปิดสมัครแบบไม่ยืนยันอีเมล กรุณาแจ้งเจ้าของระบบ');
      saveSession({...result,expires_at:Math.floor(Date.now()/1000)+(result.expires_in||3600)});
      await request('/rest/v1/rpc/rsa46_request_access',{method:'POST',body:{p_name:name}});
      await join();await showPending();
    }catch(failure){error.textContent=failure.message;if(session?.access_token)saveSession(null);button.disabled=false;}
  });
}
function loginMarkup(message=''){
  return `<div class="boot cloud-login"><span class="brand-mark">r.</span><div class="eyebrow">R-SA SCI 46 · SECURE WORKSPACE</div><h1>เข้าสู่พื้นที่ทำงานทีมค่าย</h1><p>ส่งลิงก์เข้าสู่ระบบไปยังอีเมล บัญชีที่ยังไม่ได้รับเชิญจะดูข้อมูลโครงการไม่ได้</p><form id="cloud-login-form"><label>อีเมล<input type="email" name="email" required autocomplete="email" placeholder="name@example.com" value="${esc(sessionStorage.getItem('rsa46-login-email')||'')}"></label><label class="remember-device"><input type="checkbox" name="remember" ${localStorage.getItem(REMEMBER_KEY)==='no'?'':'checked'}> จำการเข้าสู่ระบบบนอุปกรณ์นี้</label><p class="remember-hint">ไม่ต้องขอลิงก์ใหม่ทุกครั้งบนอุปกรณ์ส่วนตัว · ปิดตัวเลือกนี้เมื่อใช้เครื่องร่วมกัน</p><button class="btn primary" type="submit">ส่งลิงก์เข้าสู่ระบบ</button><button class="btn ghost" type="button" id="cloud-have-link">มีลิงก์ยืนยันแล้ว</button></form><form id="cloud-verify-form" hidden><label>วางลิงก์จากอีเมล หรือรหัส OTP<input name="token" required autocomplete="off" placeholder="วาง URL ทั้งบรรทัดจากแถบที่อยู่ หรือรหัส"></label><p>หากลิงก์เปิดเว็บไม่สำเร็จ ให้คัดลอก URL ทั้งบรรทัดจากแถบที่อยู่มาวางที่นี่ ลิงก์นี้เป็นข้อมูลลับ อย่าส่งผ่านแชต</p><button class="btn primary" type="submit">ยืนยันและเข้าสู่ระบบ</button><button class="btn ghost" type="button" id="cloud-back">เปลี่ยนอีเมล</button></form><p class="form-error" id="cloud-error" role="alert">${esc(message)}</p><small>สมาชิกคนอื่นต้องได้รับคำเชิญก่อน</small></div>`;
}
function credentialFromInput(entered,email){
  if(!/^https?:\/\//i.test(entered))return {verify:{email,token:entered,type:'email'}};
  const url=new URL(entered);
  const projectHost=new URL(config.url).hostname;
  if(url.hostname===projectHost&&url.pathname==='/auth/v1/verify'){
    const tokenHash=url.searchParams.get('token');
    if(!tokenHash)throw new Error('ลิงก์ไม่มีโทเคน');
    return {verify:{token_hash:tokenHash,type:'email'}};
  }
  const redirected=parseAuthRedirect(entered);
  if(!redirected?.session)throw new Error('ลิงก์นี้ไม่มีข้อมูลเข้าสู่ระบบของเว็บโครงการ');
  return redirected;
}
export function parseAuthRedirect(urlText,expectedOrigin=''){
  const url=new URL(urlText);
  if(!['localhost','127.0.0.1'].includes(url.hostname)&&url.origin!==expectedOrigin)return null;
  const fragment=new URLSearchParams(url.hash.replace(/^#/,''));
  if(fragment.has('error'))return {error:fragment.get('error_code')==='otp_expired'
    ? 'ลิงก์หมดอายุหรือถูกใช้ไปแล้ว กรุณาส่งลิงก์เข้าสู่ระบบใหม่'
    : 'ยืนยันอีเมลไม่สำเร็จ กรุณาส่งลิงก์เข้าสู่ระบบใหม่'};
  const access_token=fragment.get('access_token');
  const refresh_token=fragment.get('refresh_token');
  if(!access_token||!refresh_token)return null;
  return {session:{access_token,refresh_token,token_type:fragment.get('token_type')||'bearer',expires_in:Number(fragment.get('expires_in'))||3600}};
}
function consumeAuthRedirect(){
  const result=parseAuthRedirect(location.href,location.origin);
  if(!result)return '';
  history.replaceState(null,'',location.pathname+location.search+'#overview');
  if(result.session){saveSession({...result.session,expires_at:Math.floor(Date.now()/1000)+result.session.expires_in});return '';}
  saveSession(null);
  return result.error;
}
function showMagicLogin(message=''){
  document.querySelector('#app').innerHTML=loginMarkup(message);
  const login=document.querySelector('#cloud-login-form');
  const verify=document.querySelector('#cloud-verify-form');
  const err=document.querySelector('#cloud-error');
  const showVerify=()=>{login.hidden=true;verify.hidden=false;verify.querySelector('input').focus();};
  document.querySelector('#cloud-have-link').addEventListener('click',showVerify);
  login.addEventListener('submit',async event=>{
    event.preventDefault();err.textContent='';
    const email=String(new FormData(login).get('email')||'').trim().toLowerCase();
    localStorage.setItem(REMEMBER_KEY,login.elements.remember.checked?'yes':'no');
    const button=login.querySelector('button');button.disabled=true;
    try{
      await request('/auth/v1/otp',{method:'POST',auth:false,body:{email,create_user:!config?.passwordAccessEnabled}});
      sessionStorage.setItem('rsa46-login-email',email);
      showVerify();
      err.textContent='ส่งอีเมลแล้ว โปรดตรวจกล่องจดหมายและสแปม';
    }catch(error){err.textContent=error.message;}finally{button.disabled=false;}
  });
  verify.addEventListener('submit',async event=>{
    event.preventDefault();err.textContent='';
    const email=sessionStorage.getItem('rsa46-login-email');
    const entered=String(new FormData(verify).get('token')||'').trim();
    const button=verify.querySelector('button[type=submit]');button.disabled=true;
    try{
      const credential=credentialFromInput(entered,email);
      const result=credential.session||await request('/auth/v1/verify',{method:'POST',auth:false,body:credential.verify});
      saveSession({...result,expires_at:Math.floor(Date.now()/1000)+(result.expires_in||3600)});
      if(await join())document.dispatchEvent(new CustomEvent('rsa46-authenticated'));
      else await showPending();
    }catch(error){err.textContent=error.message;saveSession(null);}finally{button.disabled=false;}
  });
  document.querySelector('#cloud-back').addEventListener('click',()=>{verify.hidden=true;login.hidden=false;err.textContent='';});
}
function showLogin(message=''){if(config?.passwordAccessEnabled)showPasswordLogin(message);else showMagicLogin(message);}
export async function initialize(){
  let response;
  try{response=await fetch('/api/cloud-config',{cache:'no-store',signal:AbortSignal.timeout(15000)});}
  catch{throw new Error('เว็บตอบช้าเกินไป กรุณาลองอีกครั้ง');}
  if(!response.ok){
    if(['localhost','127.0.0.1'].includes(location.hostname)&&response.status===404)return false;
    throw new Error('ระบบออนไลน์ยังไม่พร้อม กรุณาแจ้งเจ้าของระบบ (ตั้งค่าเชื่อมต่อไม่สำเร็จ)');
  }
  const received=await response.json();
  if(!received.enabled){
    if(['localhost','127.0.0.1'].includes(location.hostname))return false;
    throw new Error('ระบบออนไลน์ยังไม่เปิดใช้งาน กรุณาแจ้งเจ้าของระบบ');
  }
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(received.url)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(received.publishableKey))throw new Error('การตั้งค่า Supabase ไม่ถูกต้อง');
  config=received;
  const redirectMessage=consumeAuthRedirect();
  if(!session){try{session=JSON.parse(localStorage.getItem(STORAGE_KEY)||sessionStorage.getItem(STORAGE_KEY)||'null');}catch{session=null;}}
  if(session){try{if(await join())return true;await showPending();}catch(error){saveSession(null);showLogin(error.message);}}
  else showLogin(redirectMessage);
  await new Promise(resolve=>document.addEventListener('rsa46-authenticated',resolve,{once:true}));
  return true;
}
export const active=()=>Boolean(config&&session?.role);
export const configured=()=>Boolean(config);
export const profile=()=>session?{id:session.user?.id||'',email:session.user?.email||'',role:session.role,name:session.user?.user_metadata?.full_name||session.user?.email?.split('@')[0]||'สมาชิก'}:null;
export const rememberDevice=()=>localStorage.getItem(REMEMBER_KEY)!=='no';
export function setRememberDevice(remember){localStorage.setItem(REMEMBER_KEY,remember?'yes':'no');if(session)saveSession(session);}
export async function logout(){
  clearInterval(pendingTimer);
  try{await ensureToken();await request('/auth/v1/logout',{method:'POST'});}catch{}
  stopRealtime();saveSession(null);location.reload();
}
async function rows(table,select='*',filters={}){
  await ensureToken();
  return reads.get(table,JSON.stringify([select,filters]),readScope(),async()=>{
  const result=[];
  const query=Object.entries(filters).map(([key,value])=>`&${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join('');
  for(let offset=0;;offset+=1000){
    const page=await request(`/rest/v1/${table}?select=${encodeURIComponent(select)}&limit=1000&offset=${offset}${query}`);
    result.push(...page);if(page.length<1000)return result;
  }
  });
}
const RECORD_COLUMNS='kind,id,version,value,updated_at';
const ACTIVITY_COLUMNS='kind,id,version,updated_at,time:value->>time,action:value->>action,recordKind:value->>kind,recordId:value->>recordId,actor:value->>actor,title:value->>title,afterTitle:value->after->>title,afterName:value->after->>name,afterVersion:value->after->>version';
async function loadRecords(){
  const scope=readScope(),now=Date.now(),revision=recordsRevision,reset=recordsReset;
  if(recordSnapshot?.scope===scope&&!recordsDirty&&recordSnapshot.expires>now)return [...recordSnapshot.rows.values()];
  const snapshot=recordSnapshot?.scope===scope?recordSnapshot:null;
  const since=snapshot?.cursor?{updated_at:'gte.'+snapshot.cursor}:{};
  const [current,history]=await Promise.all([
    rows('rsa46_records',RECORD_COLUMNS,{kind:'not.in.(activity,sponsors)',...since}),
    rows('rsa46_records',ACTIVITY_COLUMNS,{kind:'eq.activity',order:'updated_at.asc,id.asc',...since})
  ]);
  const merged=new Map(snapshot?.rows||[]);let cursor=snapshot?.cursor||'';
  for(const row of [...current,...history]){
    const result=row.kind==='activity'?{...row,value:{time:row.time,action:row.action,kind:row.recordKind,recordId:row.recordId,actor:row.actor,title:row.title||row.afterTitle||row.afterName||row.recordKind,afterVersion:row.afterVersion}}:row;
    const key=row.kind+'|'+row.id,old=merged.get(key);
    if(!old||row.version>=old.version)merged.set(key,result);
    if(row.updated_at>cursor)cursor=row.updated_at;
  }
  if(reset===recordsReset&&scope===readScope()){recordSnapshot={scope,rows:merged,cursor,expires:now+20000};recordsDirty=recordsRevision!==revision;}
  return [...merged.values()];
}
export async function state(){
  await ensureToken();
  const scope=readScope();
  const member=session.role==='member',advisor=session.role==='advisor';
  const route=typeof location==='undefined'?'overview':location.hash.slice(1);
  const [metaRows,records,members,photos,signing,accessRequests,budgetTransfers,billGroups]=await Promise.all([
    rows('rsa46_meta','value'),loadRecords(),
    rows('rsa46_members',config.passwordAccessEnabled?'user_id,email,role,department_id,display_name,permissions':'user_id,email,role,department_id'),member?[]:rows('rsa46_photos','id,filename,mime,created_at,storage_path'),member?{available:false,slots:[],approvals:[],events:[],rounds:[],mySignature:''}:signingState(),
    session.role==='owner'&&config.passwordAccessEnabled?rows('rsa46_access_requests','user_id,email,display_name,status,requested_at,decided_at,assigned_role'):Promise.resolve([]),
    member||advisor?[]:rows('rsa46_budget_transfers','id,batch_id,source_budget_id,target_budget_id,amount,reason,created_by,created_at'),
    rows('rsa46_bill_groups','id,name,bg,border,target,sort_order',{order:'sort_order.asc,id.asc'})
  ]);
  const ownMember=members.find(row=>row.user_id===session.user.id);
  if(ownMember&&roleNames[ownMember.role]&&ownMember.role!==session.role){saveSession({...session,role:ownMember.role});return state();}
  if(metaRows.length!==1)throw new Error('ยังไม่พบข้อมูลตั้งต้นของโครงการใน Supabase');
  const data=Object.fromEntries(RECORD_KINDS.map(kind=>[kind,[]]));
  for(const row of records){if(data[row.kind])data[row.kind].push({...row.value,id:row.id,version:row.version});}
  if(session.role==='advisor'){
    data.budget=await reads.get('rsa46_records','rpc:advisor-budget',readScope(),()=>request('/rest/v1/rpc/rsa46_advisor_budget',{method:'POST',body:{}}));
  }
  data.decisions=data.decisions.map(row=>{
    if(row.id==='decision-budget'&&[row.description,row.resolution].some(text=>String(text||'').includes('Notion')))return {...row,description:'ฐานงบหลักคือรายการงบที่แก้ไขได้ในเว็บ ส่วนงบในเล่มโครงการเป็นอิสระ',resolution:'ยอดงบปัจจุบันคำนวณจากรายการที่ไม่ยกเลิก'};
    if(row.id==='decision-team'&&String(row.description||'').includes('Notion'))return {...row,description:'ฝ่าย ผู้รับผิดชอบ และกำหนดส่งรอให้ทีมกำหนดหลังเข้าระบบ'};
    return row;
  });
  data.members=members.map(row=>({id:row.user_id,name:row.display_name||row.email.split('@')[0],email:row.email,role:row.role,department:row.department_id||'',permissions:row.permissions||{},version:1}));
  data.bookPhotos=photos.map(row=>({id:row.id,name:row.filename,mime:row.mime,createdAt:row.created_at,storagePath:row.storage_path}));
  data.budgetTransfers=budgetTransfers.map(row=>({id:row.id,batchId:row.batch_id,sourceBudgetId:row.source_budget_id,targetBudgetId:row.target_budget_id,amount:Number(row.amount),reason:row.reason,createdBy:row.created_by,createdAt:row.created_at}));
  data.billGroups=billGroups.map(row=>({id:row.id,name:row.name,bg:row.bg,border:row.border,target:row.target==null?null:Number(row.target)}));
  data.externalExpenses=null;
  if(route==='budget'&&!member&&!advisor){
    try{
      const token=await ensureToken();
      data.externalExpenses=await reads.get('rsa46_external_expenses','snapshot-2026-11-07',readScope(),async()=>{
        const response=await fetch('/api/other-department-expenses',{headers:{Authorization:`Bearer ${token}`},cache:'no-store',signal:AbortSignal.timeout(12000)});
        if(!response.ok)throw new Error('ไม่สามารถโหลดข้อมูลชีตค่าใช้จ่ายฝ่ายอื่น');
        return response.json();
      });
    }catch{data.externalExpenses=null;data.externalExpensesError=true;}
  }
  data.billGroupCanManage=session.role==='owner';
  data.ownerExpenseBaseline=route==='budget'&&session.role==='owner'
    ?await rows('rsa46_owner_expense_baseline','budget_id,expense_id,original_amount,before_latest_adjustment,adjustment_3500,adjustment_500')
    :route==='budget'?[]:null;
  data.signing=signing;
  data.accessRequests=accessRequests;
  try{data.receiptReviews=member||advisor?[]:await rows('rsa46_receipt_reviews','budget_id,expense_id,status,note,reviewed_by,reviewed_at');receiptReviewAvailable=!member&&!advisor;}
  catch(error){if(error.status!==404)throw error;data.receiptReviews=[];receiptReviewAvailable=false;}
  data.memberOverview=null;
  if(session.role==='member'){
    try{data.memberOverview=await reads.get('rsa46_records','rpc:member-overview',readScope(),()=>request('/rest/v1/rpc/rsa46_member_project_overview',{method:'POST',body:{}}));}
    catch(error){if(error.status!==404)throw error;}
  }
  data.meta={...metaRows[0].value,projectBudget:data.budget.filter(row=>row.status!=='ยกเลิก').reduce((sum,row)=>sum+(Number(row.planned)||0),0),budgetSource:'รายการงบหลักในเว็บ'};
  if(signing.available&&['proposal','summary','signing'].includes(route)){
    const versions=[['proposal',data.bookDrafts.find(row=>row.id==='rsa-proposal')?.version],['summary',data.summaryDrafts.find(row=>row.id==='rsa-summary')?.version]];
    const selected=versions.flatMap(([book,version])=>version?(signing.slots||[]).filter(slot=>slot.book_kind===book).map(slot=>latestApproval(signing.approvals,slot,version)).filter(Boolean):[]);
    const ids=[...new Set(selected.map(item=>item.id))];
    const images=ids.length?[await rows('rsa46_approvals','id,signature_png',{id:'in.('+ids.join(',')+')',revoked_at:'is.null'})]:[];
    const pngs=new Map(images.flat().map(row=>[row.id,row.signature_png]));
    const profiles=await rows('rsa46_signature_profiles','user_id,signature_png',{user_id:'eq.'+session.user.id});
    signing.approvals=signing.approvals.map(row=>({...row,signature_png:pngs.get(row.id)||''}));
    signing.mySignature=profiles[0]?.signature_png||'';signing.imagesLoaded=true;
  }
  if(scope!==readScope())throw new Error('บัญชีหรือสิทธิ์เปลี่ยนระหว่างโหลด กรุณาโหลดหน้าใหม่');
  return data;
}
export async function reviewReceipt(budgetId,expenseId,status,note=''){
  if(!['owner','lead','secretary'].includes(session?.role))throw new Error('บัญชีนี้ไม่มีสิทธิ์ตรวจบิล');
  await ensureToken();
  return request('/rest/v1/rpc/rsa46_review_receipt',{method:'POST',body:{p_budget_id:budgetId,p_expense_id:expenseId,p_status:status,p_note:note}});
}
export async function decideAccess(userId,approve,role='member'){
  if(session?.role!=='owner')throw new Error('เฉพาะเจ้าของระบบอนุมัติสมาชิกได้');
  await ensureToken();
  return request('/rest/v1/rpc/rsa46_decide_access',{method:'POST',body:{p_user_id:userId,p_approve:approve,p_role:role}});
}
export async function setPassword(password){
  if(!session?.role)throw new Error('กรุณาเข้าสู่ระบบก่อน');
  if(typeof password!=='string'||password.length<10)throw new Error('รหัสผ่านต้องมีอย่างน้อย 10 ตัวอักษร');
  await ensureToken();
  return request('/auth/v1/user',{method:'PUT',body:{password}});
}
export async function updateProfile(name){
  const fullName=String(name||'').trim();
  if(fullName.length<2||fullName.length>100)throw new Error('ชื่อในทีมต้องมี 2–100 ตัวอักษร');
  await ensureToken();
  const user=await request('/auth/v1/user',{method:'PUT',body:{data:{...session.user?.user_metadata,full_name:fullName}}});
  session={...session,user};saveSession(session);
  return profile();
}
export async function photoBlob(photo){
  await ensureToken();
  const path=String(photo?.storagePath||'');
  if(!/^(book|receipts)\/[a-f0-9-]{36}\.(jpg|jpeg|png|webp)$/i.test(path))throw new Error('เส้นทางภาพไม่ถูกต้อง');
  const response=await fetch(`${config.url}/storage/v1/object/authenticated/rsa46-private/${path.split('/').map(encodeURIComponent).join('/')}`,{headers:headers(),cache:'no-store'});
  if(!response.ok)throw new Error('เปิดภาพไม่ได้ กรุณาตรวจสิทธิ์หรือโหลดหน้าใหม่');
  return response.blob();
}
async function signingState(){
  try{
    const [slots,approvals,events,rounds,profiles]=await Promise.all([
      rows('rsa46_approval_slots','id,book_kind,slot_kind,position,signer_user_id,display_name,position_title'),
      rows('rsa46_approvals','id,slot_id,book_kind,draft_version,draft_sha256,signer_user_id,display_name,position_title,approved_at,revoked_at,revoked_by,revoke_reason'),
      rows('rsa46_approval_events','id,approval_id,slot_id,book_kind,draft_version,event_kind,actor_user_id,display_name,position_title,reason,occurred_at'),
      rows('rsa46_book_review_rounds','id,book_kind,draft_version,draft_sha256,submitted_by,submitted_at'),
      rows('rsa46_signature_profiles','user_id,updated_at',{user_id:'eq.'+session.user.id})
    ]);
    return {available:true,slots,approvals,events,rounds,mySignature:'',hasMySignature:Boolean(profiles[0]),imagesLoaded:false};
  }catch(error){if(error.status===404)return {available:false,slots:[],approvals:[],events:[],rounds:[],mySignature:''};throw error;}
}
export async function submitBookForSigning(book,version){
  if(session?.role!=='owner')throw new Error('เฉพาะเจ้าของระบบส่งเล่มให้ลงนามได้');
  await ensureToken();
  return request('/rest/v1/rpc/rsa46_submit_book_for_signing',{method:'POST',body:{p_book_kind:book,p_version:version}});
}
export async function saveSignature(signature_png){
  if(typeof signature_png!=='string'||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(signature_png)||signature_png.length>120000)throw new Error('ลายเซ็นต้องเป็นภาพ PNG ขนาดไม่เกิน 90 KB');
  await ensureToken();
  await request('/rest/v1/rsa46_signature_profiles?on_conflict=user_id',{method:'POST',body:{user_id:session.user.id,signature_png},extraHeaders:{Prefer:'resolution=merge-duplicates'}});
}
export async function saveSigningSlot(slot){
  if(session?.role!=='owner')throw new Error('เฉพาะเจ้าของระบบตั้งค่าช่องลงนามได้');
  await ensureToken();
  const body={book_kind:slot.book_kind,slot_kind:slot.slot_kind,position:slot.position,signer_user_id:slot.signer_user_id||null,display_name:slot.display_name||'',position_title:slot.position_title||''};
  if(slot.id){
    await request(`/rest/v1/rsa46_approval_slots?id=eq.${encode(slot.id)}`,{method:'PATCH',body});
  }else await request('/rest/v1/rsa46_approval_slots',{method:'POST',body});
}
export async function deleteSigningSlot(id){
  if(session?.role!=='owner')throw new Error('เฉพาะเจ้าของระบบลบช่องลงนามได้');
  await ensureToken();await request(`/rest/v1/rsa46_approval_slots?id=eq.${encode(id)}`,{method:'DELETE'});
}
export async function approveSigningSlot(id,version){
  await ensureToken();
  return request('/rest/v1/rpc/rsa46_approve_slot',{method:'POST',body:{p_slot:id,p_version:version}});
}
export async function revokeSigningApproval(id,reason){
  await ensureToken();
  return request('/rest/v1/rpc/rsa46_revoke_approval',{method:'POST',body:{p_approval:id,p_reason:reason}});
}
const encode=v=>encodeURIComponent(v);
async function writeRecord(kind,id,input,currentState){
  await ensureToken();
  if(!RECORD_KINDS.includes(kind)||['activity','sponsors'].includes(kind))throw new Error('ไม่อนุญาตให้แก้ไขข้อมูลประเภทนี้');
  const previous=id?currentState?.[kind]?.find(row=>row.id===id):null;
  if(id&&(!previous||previous.version!==input.version)){const error=new Error('ข้อมูลถูกแก้ไขแล้ว กรุณาโหลดใหม่');error.status=409;throw error;}
  const recordId=id||crypto.randomUUID();
  const version=previous?previous.version+1:1;
  const value={...(previous||{}),...input,id:recordId,version};
  if(kind==='budget'&&previous?.status!=='ยกเลิก'&&value.status==='ยกเลิก'&&((previous?.transactions||[]).length||Number(previous?.actual||0)>0||previous?.actualDate||previous?.evidenceUrl))throw new Error('รายการนี้มีประวัติใช้จ่ายหรือบิล จึงลบจากงบไม่ได้');
  if(kind==='budget'&&value.status==='ยกเลิก'&&currentState?.budgetTransfers?.some(item=>[item.sourceBudgetId,item.targetBudgetId].includes(recordId)))throw new Error('รายการนี้มีประวัติถัวงบ จึงยกเลิกไม่ได้');
  if(kind==='budget'&&currentState?.budgetTransfers?.some(item=>[item.sourceBudgetId,item.targetBudgetId].includes(recordId))){
    const balances=budgetBalances([...(currentState.budget||[]).filter(row=>row.id!==recordId),value],currentState.budgetTransfers);
    if((balances.get(recordId)?.available||0)<0)throw new Error('ยอดใช้จริงเกินวงเงินหลังถัว กรุณาตรวจยอดอีกครั้ง');
  }
  if(kind==='budget'&&Array.isArray(value.transactions)&&value.transactions.length&&Math.abs(expenseTotal(value.transactions)-Number(value.actual))>0.001)throw new Error('ยอดใช้จริงไม่ตรงกับรายการจ่าย');
  validateSroiRecord(kind,value);
  const body={kind,id:recordId,version,value,updated_by:session.user.id};
  const query=id?`?kind=eq.${encode(kind)}&id=eq.${encode(id)}&version=eq.${previous.version}&select=kind,id,version,value`:'?select=kind,id,version,value';
  const result=await request('/rest/v1/rsa46_records'+query,{method:id?'PATCH':'POST',body:id?{version,value,updated_by:session.user.id}:body,extraHeaders:{Prefer:'return=representation'}});
  if(result.length!==1){const error=new Error('ข้อมูลถูกแก้ไขจากอีกหน้าต่างแล้ว กรุณาโหลดใหม่');error.status=409;throw error;}
  return {record:{...result[0].value,id:result[0].id,version:result[0].version}};
}
async function writeMember(id,input,currentState){
  if(session?.role!=='owner')throw new Error('เฉพาะเจ้าของระบบแก้ไขข้อมูลสมาชิกได้');
  if(!id)throw new Error('สมาชิกใหม่ต้องสมัครและรอเจ้าของระบบอนุมัติก่อน');
  const previous=currentState?.members?.find(row=>row.id===id);
  if(!previous)throw new Error('ไม่พบบัญชีสมาชิก กรุณาโหลดหน้าใหม่');
  if(input.version!==previous.version){const error=new Error('ข้อมูลสมาชิกเปลี่ยนไปแล้ว กรุณาโหลดใหม่');error.status=409;throw error;}
  const body=memberRosterUpdate(previous,input,currentState.departments||[]);
  await ensureToken();
  const result=await request(`/rest/v1/rsa46_members?user_id=eq.${encode(id)}&role=eq.${encode(previous.role)}&select=user_id,email,role,department_id,display_name,permissions`,{
    method:'PATCH',body,extraHeaders:{Prefer:'return=representation'}
  });
  if(result.length!==1){const error=new Error('ข้อมูลสมาชิกเปลี่ยนจากอีกหน้าต่างแล้ว กรุณาโหลดใหม่');error.status=409;throw error;}
  const row=result[0];
  return {record:{id:row.user_id,name:row.display_name||row.email.split('@')[0],email:row.email,role:row.role,department:row.department_id||'',permissions:row.permissions||{},version:1}};
}
export async function api(path,options={},currentState){
  if(path==='/api/state')return state();
  if(path==='/api/bill-groups/manage'){
    if(session?.role!=='owner')throw new Error('เฉพาะบัญชีเจ้าของระบบจัดการกองบิลได้');
    const input=JSON.parse(options.body||'{}');
    await ensureToken();
    const id=await request('/rest/v1/rpc/rsa46_manage_bill_group',{method:'POST',body:{p_action:input.action,p_id:input.id||null,p_name:input.name||null,p_bg:input.bg||null,p_border:input.border||null,p_target:input.target??null}});
    invalidateReads('rsa46_bill_groups');invalidateReads('rsa46_records');
    return {id};
  }
  if(path==='/api/budget/allocate'){
    if(!['owner','lead'].includes(session?.role))throw new Error('บัญชีนี้ถัวงบไม่ได้');
    const input=JSON.parse(options.body||'{}');
    await ensureToken();
    const count=await request('/rest/v1/rpc/rsa46_allocate_budget',{method:'POST',body:{p_batch:input.batchId,p_target_id:input.targetId,p_sources:input.sources,p_reason:input.reason,p_new:input.newItem||null}});
    invalidateReads('rsa46_budget_transfers');
    return {count};
  }
  if(path==='/api/budget/categories/rename'){
    if(!['owner','lead'].includes(session?.role))throw new Error('บัญชีนี้แก้ชื่อหมวดงบไม่ได้');
    const input=JSON.parse(options.body||'{}');
    await ensureToken();
    const count=await request('/rest/v1/rpc/rsa46_rename_budget_category',{method:'POST',body:{p_old_name:input.oldName,p_new_name:input.newName,p_expected:input.expected}});
    return {count};
  }
  const match=path.match(/^\/api\/records\/([A-Za-z]+)(?:\/([A-Za-z0-9_-]+))?$/);
  if(match){
    const input=JSON.parse(options.body||'{}');
    if(match[1]==='members')return writeMember(match[2],input,currentState);
    return writeRecord(match[1],match[2],input,currentState);
  }
  if(path==='/api/comments'){
    const input=JSON.parse(options.body||'{}');
    if(!currentState?.tasks?.some(task=>task.id===input.taskId)||!String(input.text||'').trim())throw new Error('กรุณาเลือกงานและกรอกความคิดเห็น');
    const result=await writeRecord('comments',null,{taskId:input.taskId,text:input.text.trim(),time:new Date().toISOString(),actor:session.user.id},currentState);
    return result;
  }
  if(path.includes('/action'))throw new Error('การสร้างงานจาก AAR แบบอะตอมกำลังเชื่อมต่อกับฐานข้อมูล กรุณาสร้างงานจากหน้า “งานทั้งหมด” ชั่วคราว');
  throw new Error('Cloud API ไม่รองรับเส้นทางนี้');
}
export async function authorizationHeader(){await ensureToken();return {'Authorization':`Bearer ${session.access_token}`};}
export async function uploadPhoto(file,encodedName,purpose='book'){
  await ensureToken();
  if(!(file instanceof File)||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw new Error('ภาพต้องเป็น JPEG, PNG หรือ WebP ไม่เกิน 8 MB');
  const id=crypto.randomUUID(),extension=file.type==='image/jpeg'?'jpg':file.type.split('/')[1];
  const storagePath=`${purpose==='receipt'?'receipts':'book'}/${id}.${extension}`;
  const response=await fetch(`${config.url}/storage/v1/object/rsa46-private/${storagePath}`,{method:'POST',headers:headers(true,{'Content-Type':file.type,'x-upsert':'false'}),body:file});
  if(!response.ok){let body;try{body=await response.json();}catch{}throw new Error(errorText(body));}
  let filename='ภาพกิจกรรม';try{filename=decodeURIComponent(encodedName||filename).slice(0,150);}catch{}
  const result=await request('/rest/v1/rsa46_photos?select=id,filename,mime,created_at',{method:'POST',body:{id,storage_path:storagePath,filename,mime:file.type,uploaded_by:session.user.id},extraHeaders:{Prefer:'return=representation'}});
  if(result.length!==1)throw new Error('อัปโหลดภาพแล้วแต่บันทึกข้อมูลภาพไม่สำเร็จ กรุณาแจ้งเจ้าของระบบ');
  return {id,name:filename,mime:file.type,createdAt:result[0].created_at,storagePath};
}
let realtimeGeneration=0;
export function realtimeSubscriptions({receiptReviews=false,accessRequests=false}={}){
  const keys={
    rsa46_records:['kind','id'],
    rsa46_budget_transfers:['id'],
    rsa46_members:['user_id'],
    rsa46_approval_slots:['id'],
    rsa46_approvals:['id'],
    rsa46_approval_events:['id'],
    rsa46_book_review_rounds:['id'],
    rsa46_receipt_reviews:['budget_id','expense_id'],
    rsa46_access_requests:['user_id']
  };
  return ['rsa46_records','rsa46_budget_transfers','rsa46_members','rsa46_approval_slots','rsa46_approvals','rsa46_approval_events','rsa46_book_review_rounds',...(receiptReviews?['rsa46_receipt_reviews']:[]),...(accessRequests?['rsa46_access_requests']:[])]
    .map(table=>({event:'*',schema:'public',table,select:keys[table],...(table==='rsa46_records'?{filter:'kind=neq.activity'}:{})}));
}
export function connectRealtime(onChange,onStatus){
  if(!active())return;
  stopRealtime();stopped=false;
  const generation=++realtimeGeneration;
  let attempts=0,wasConnected=false;
  // During a service outage, avoid a connection attempt every few seconds from
  // every open tab. Normal data reads and saves remain available independently.
  const retry=()=>{if(stopped||generation!==realtimeGeneration)return;const delay=Math.min(120000,3000*2**Math.min(attempts++,6));reconnect=setTimeout(connect,delay);};
  const connect=async()=>{
    if(stopped||generation!==realtimeGeneration)return;
    try{await ensureToken();}catch{onStatus(false);retry();return;}
    if(stopped||generation!==realtimeGeneration)return;
    const url=config.url.replace(/^http/,'ws')+`/realtime/v1/websocket?apikey=${encode(config.publishableKey)}&vsn=1.0.0`;
    const socket=new WebSocket(url);realtime=socket;let ref=0,beat=null;
    const current=()=>!stopped&&generation===realtimeGeneration&&socket===realtime;
    const send=(topic,event,payload,joinRef=null)=>socket.readyState===WebSocket.OPEN&&socket.send(JSON.stringify({topic,event,payload,ref:String(++ref),join_ref:joinRef}));
    socket.onopen=()=>{
      if(!current()){socket.close();return;}
      send('realtime:rsa46-workspace','phx_join',{config:{broadcast:{ack:false,self:false},presence:{enabled:false},postgres_changes:realtimeSubscriptions({receiptReviews:receiptReviewAvailable,accessRequests:config.passwordAccessEnabled}),private:false},access_token:session.access_token},'1');
      beat=setInterval(()=>send('phoenix','heartbeat',{}),20000);heartbeat=beat;
    };
    socket.onmessage=event=>{
      if(!current())return;let message;try{message=JSON.parse(event.data);}catch{return;}
      if(message.event==='phx_reply'&&message.topic==='realtime:rsa46-workspace'){
        if(message.payload?.status==='ok'){
          attempts=0;onStatus(true);
          if(wasConnected){invalidateReads();onChange({reconnected:true});}
          wasConnected=true;
        }else{onStatus(false);socket.close();}
      }
      if(message.event==='postgres_changes'){
        const change=message.payload?.data||message.payload;
        invalidateReads(change?.table);
        if(change?.table==='rsa46_records'&&change?.type==='DELETE'){recordSnapshot=null;recordsReset++;}
        onChange(change);
      }
      if(message.event==='system'&&message.payload?.status==='error'){onStatus(false);socket.close();}
    };
    socket.onclose=()=>{clearInterval(beat);if(!current())return;onStatus(false);retry();};
    socket.onerror=()=>{if(current())onStatus(false);};
  };
  connect();
}
export function stopRealtime(){
  stopped=true;realtimeGeneration++;clearInterval(heartbeat);clearTimeout(reconnect);
  if(realtime){realtime.onclose=null;realtime.close();}realtime=null;
}
