export default function handler(_request,response){
  response.setHeader('Cache-Control','no-store');
  response.status(410).json({error:'ระบบใบสมัครน้องค่ายปิดใช้งานแล้ว',retired:true});
}
