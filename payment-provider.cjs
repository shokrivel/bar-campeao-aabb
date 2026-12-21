const {createHash}=require('node:crypto')
function gateway(env,send=fetch){
 if(!env.GATEWAY_API)return null
 const {GATEWAY_API:base,GATEWAY_TOKEN:token,GATEWAY_ACCOUNT:account,GATEWAY_CHECKOUT:origin,GATEWAY_MODE:mode}=env
 function validOrigin(s){
  try{const u=new URL(s);return u.protocol==='https:'&&u.origin===s&&u.port===''}catch{return false}
 }
 if(!validOrigin(base)||!validOrigin(origin)||!token||/\s/.test(token)||!account||!/^[a-zA-Z0-9_-]{1,80}$/.test(account)||!['sandbox','live'].includes(mode))
  throw Error('Invalid gateway settings')
 const scope=createHash('sha256').update(JSON.stringify([base,origin,account,mode])).digest('hex')
 async function request(path,data){
  const response=await send(base+'/v1/'+path,{
   method:data?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(10000),
   headers:{Authorization:'Bearer '+token,'X-Merchant':account,...(data?{'Content-Type':'application/json','Idempotency-Key':data.ref}:{})},
   body:data?JSON.stringify(data):undefined
  })
  if(!response.ok)throw Error('Gateway unavailable')
  const result=await response.json()
  if(result.account!==account||result.mode!==mode)throw Error('Gateway mismatch')
  return result
 }
 return {
  scope,mode,origin,
  validUrl(value){
   try{const u=new URL(value);return u.origin===origin&&u.protocol==='https:'&&!u.username&&!u.password}catch{return false}
  },
  async check(){
   const result=await request('capabilities')
   if(result.currency!=='BRL'||!Array.isArray(result.methods))throw Error('Unsupported currency or methods')
   const methods=['Pix','Cartao'].filter(m=>result.methods.includes(m))
   if(!methods.length)throw Error('No methods')
   return methods
  },
  async create(ref,draft){
   if(mode!=='live')throw Error('Disabled')
   const r=await request('checkouts',{ref,amount:draft.total,currency:'BRL',method:draft.pay})
   if(r.ref!==ref||typeof r.remote!=='string'||!/^[\w-]{1,150}$/.test(r.remote)||!this.validUrl(r.url))throw Error('Invalid checkout')
   return {remote:r.remote,url:r.url}
  },
  async query(remote){
   const r=await request('checkouts/'+encodeURIComponent(remote))
   if(!['paid','pending','expired','failed','review'].includes(r.status))throw Error('Invalid status')
   return r
  }
 }
}
module.exports=gateway
