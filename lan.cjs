const https=require('node:https'),crypto=require('node:crypto')
const apiActions=new Set(['state','login','logout','register','profile','newCode','recover','logoutAll','changePassword','buy','move','message'])
function create({key,cert,host,code,handler}){
  if(!/^\d{8}$/.test(code))throw Error('Invalid pairing code')
  const failures=new Map()
  return https.createServer({key,cert,minVersion:'TLSv1.2'},(req,res)=>{
    const reject=status=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({error:'Confira os dados de conexão.'}))}
    if(req.headers.host!==host||req.method!=='POST'||req.url!=='/api'||req.headers.origin)return reject(403)
    const ip=req.socket.remoteAddress,now=Date.now()
    for(const [addr,f] of failures)if(f.expires<=now)failures.delete(addr)
    const f=failures.get(ip)||{count:0,expires:now+60000}
    if(f.count>=6)return reject(429)
    const provided=req.headers['x-club-pair']||''
    if(!/^\d{8}$/.test(provided)||!crypto.timingSafeEqual(Buffer.from(provided),Buffer.from(code))){
      f.count++;failures.set(ip,f);return reject(403)
    }
    failures.delete(ip)
    req.localClientOnly=true
    handler(req,res)
  })
}
module.exports={create,apiActions}
