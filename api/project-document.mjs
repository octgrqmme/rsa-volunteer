import document from '../data/project-document-2.2.json' with { type: 'json' };

export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='GET')return res.status(405).json({error:'method not allowed'});
  const token=/^Bearer ([A-Za-z0-9._-]{50,5000})$/.exec(req.headers.authorization||'')?.[1];
  const url=process.env.RSA46_SUPABASE_URL;
  const key=process.env.RSA46_SUPABASE_PUBLISHABLE_KEY;
  if(!token||!url||!key)return res.status(401).json({error:'กรุณาเข้าสู่ระบบ'});
  try{
    const response=await fetch(`${url}/rest/v1/rpc/rsa46_join`,{
      method:'POST',headers:{apikey:key,Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(10000)
    });
    if(!response.ok||await response.json()!=='owner')return res.status(403).json({error:'เฉพาะเจ้าของระบบ'});
    return res.status(200).json(document);
  }catch{return res.status(503).json({error:'ตรวจสอบสิทธิ์ไม่สำเร็จ'});}
}
