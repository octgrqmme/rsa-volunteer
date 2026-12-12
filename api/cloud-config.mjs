export default function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET')return res.status(405).json({error:'method not allowed'});
  const url=process.env.RSA46_SUPABASE_URL;
  const publishableKey=process.env.RSA46_SUPABASE_PUBLISHABLE_KEY;
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url||'')||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey||''))
    return res.status(503).json({enabled:false});
  return res.status(200).json({enabled:true,url,publishableKey,passwordAccessEnabled:process.env.RSA46_PASSWORD_ACCESS_ENABLED==='true'});
}
