// The location is the centre of Ban Da Lam village, not a surveyed school gate.
export const CAMP_LOCATION={name:'บ้านดาหลำ ต.เขาขาว อ.ละงู จ.สตูล',latitude:6.915302,longitude:99.823935};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=iso=>new Intl.DateTimeFormat('th-TH',{weekday:'short',day:'numeric',month:'short'}).format(new Date(`${iso}T12:00:00`));
export function weatherRisk(day){
  const rain=Number(day.precipitation_sum||0),probability=Number(day.precipitation_probability_max||0),wind=Number(day.wind_speed_10m_max||0);
  if(rain>=15||probability>=80||wind>=45)return {level:'high',label:'เสี่ยงสูง',advice:'เตรียมฐานในร่ม เลื่อนงานทาสี/กลางแจ้ง และทบทวนการเดินทาง'};
  if(rain>=5||probability>=55||wind>=30)return {level:'medium',label:'เฝ้าระวัง',advice:'เตรียมแผนสำรองในร่มและกันเปียกอุปกรณ์'};
  return {level:'low',label:'ติดตาม',advice:'ติดตามพยากรณ์ซ้ำก่อนจัดกิจกรรม'};
}
export async function loadWeather(){
  const key='rsa46-weather-forecast-v1';
  try{const saved=JSON.parse(sessionStorage.getItem(key)||'null');if(saved&&Date.now()-saved.at<30*60*1000)return saved.value;}catch{}
  const url=new URL('https://api.open-meteo.com/v1/forecast');
  for(const [key,value] of Object.entries({latitude:CAMP_LOCATION.latitude,longitude:CAMP_LOCATION.longitude,daily:'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max',timezone:'Asia/Bangkok',forecast_days:16}))url.searchParams.set(key,value);
  const response=await fetch(url,{signal:AbortSignal.timeout(12000)});if(!response.ok)throw new Error(`พยากรณ์อากาศไม่พร้อม (HTTP ${response.status})`);
  const json=await response.json();if(!Array.isArray(json.daily?.time))throw new Error('รูปแบบข้อมูลพยากรณ์ไม่ถูกต้อง');
  const value={updatedAt:new Date().toISOString(),days:json.daily.time.map((iso,index)=>Object.fromEntries(Object.entries(json.daily).map(([key,values])=>[key,values[index]])))};
  try{sessionStorage.setItem(key,JSON.stringify({at:Date.now(),value}));}catch{}
  return value;
}
export function renderWeather(state,tasks=[],period={}){
  const campStart=period.campStart||'2026-10-28',campEnd=period.campEnd||'2026-11-03';
  const rows=state.days||[],camp=rows.filter(row=>row.time>=campStart&&row.time<=campEnd);
  const prep=rows.filter(row=>row.time<campStart).slice(-5),visible=camp.length?camp:prep;
  const sensitive=tasks.filter(task=>!task.archived&&task.weatherSensitive&&task.status!=='done');
  const content=state.status==='loading'?'<p>กำลังอ่านพยากรณ์ล่าสุด…</p>':state.status==='error'?`<p class="form-error">${esc(state.error)}</p><button class="btn compact" data-action="weather-retry">ลองใหม่</button>`:!rows.length?'<p>กดเปิดพยากรณ์เพื่อดูข้อมูลล่าสุด</p>':`<div class="weather-days">${visible.map(day=>{const risk=weatherRisk(day);return `<article class="weather-day ${risk.level}"><strong>${date(day.time)}</strong><span class="pill ${risk.level==='high'?'red':risk.level==='medium'?'amber':'green'}">${risk.label}</span><b>${Math.round(day.temperature_2m_max||0)}°</b><small>ฝน ${Math.round(day.precipitation_probability_max||0)}% · ${Number(day.precipitation_sum||0).toFixed(1)} มม.</small><small>ลมสูงสุด ${Math.round(day.wind_speed_10m_max||0)} กม./ชม.</small><span>${risk.advice}</span></article>`}).join('')}</div>${!camp.length?`<p class="weather-horizon">ช่วงค่าย ${date(campStart)}–${date(campEnd)} ยังอยู่นอกช่วงพยากรณ์ 16 วัน จึงยังไม่แสดงตัวเลขของวันค่าย กรุณากลับมาตรวจเมื่อใกล้เริ่มค่าย</p>`:''}${sensitive.length?`<div class="weather-sensitive"><strong>งานที่ควรเตรียมแผนฝน ${sensitive.length} รายการ</strong><ul>${sensitive.slice(0,8).map(task=>`<li><button data-action="edit" data-kind="tasks" data-id="${esc(task.id)}">${esc(task.title)}</button> · ${esc(task.rainPlan||'ยังไม่ระบุแผนสำรอง')}</li>`).join('')}</ul></div>`:''}`;
  return `<section class="panel weather-panel"><div class="panel-head"><div><h2>สภาพอากาศ & ผลกระทบต่องาน</h2><small>${esc(CAMP_LOCATION.name)} · พิกัดระดับหมู่บ้าน · Open-Meteo</small></div><button class="btn compact" data-action="weather-retry">อัปเดต</button></div><div class="panel-body">${content}<small class="weather-source">พยากรณ์เป็นความเป็นไปได้ ไม่ใช่คำเตือนภัยทางการ · อัปเดต ${state.updatedAt?new Date(state.updatedAt).toLocaleString('th-TH'):'—'} · <a href="https://open-meteo.com/en/docs" target="_blank" rel="noopener">ที่มา Open-Meteo</a></small></div></section>`;
}
