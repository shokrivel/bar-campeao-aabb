const {randomUUID}=require('node:crypto')
function payments(db,provider,issue,notify,now=Date.now){
 db.exec(`CREATE TABLE IF NOT EXISTS checkout(
  ref TEXT PRIMARY KEY, token TEXT UNIQUE, uid INTEGER, draft TEXT, scope TEXT, created INTEGER,
  status TEXT, remote TEXT, url TEXT, due INTEGER, ticket TEXT, UNIQUE(scope,remote));
  CREATE INDEX IF NOT EXISTS checkout_due ON checkout(status,due);
  CREATE INDEX IF NOT EXISTS checkout_uid ON checkout(uid,created)`)
 const sql=q=>db.prepare(q)
 const scope=provider?.scope
 function existing(uid,token){
  const row=sql('SELECT * FROM checkout WHERE token=?').get(token)
  if(!row)return
  if(row.uid!==uid)throw Error('Pedido indisponivel')
  return {checkout:row.ref,status:row.status,ticket:row.ticket||undefined}
 }
 function reserve(draft,token){
  const prior=existing(draft.uid,token)
  if(prior)return prior
  if(!provider||!Number.isSafeInteger(draft.total)||draft.total<=0)throw Error('Pagamento indisponivel')
  if(sql("SELECT 1 FROM checkout WHERE uid=? AND status IN ('queued','creating','pending','review')").get(draft.uid))
   throw Error('Confira o pagamento anterior em Pedidos.')
  const ref=randomUUID()
  sql("INSERT INTO checkout(ref,token,uid,draft,scope,created,status,due) VALUES(?,?,?,?,?,?,'queued',?)")
    .run(ref,token,draft.uid,JSON.stringify(draft),scope,now(),now())
  return {checkout:ref,status:'queued'}
 }
 function list(uid,admin){
  if(!admin&&!uid)return []
  return sql("SELECT ref,created,status,draft,url,scope FROM checkout WHERE status!='paid' AND (uid=? OR ?=1) ORDER BY created DESC LIMIT 30")
   .all(uid||0,Number(admin)).map(r=>{
    const {total,pay,origin}=JSON.parse(r.draft)
    return {ref:r.ref,created:r.created,status:r.status,total,pay,origin,
      url:!admin&&provider&&r.scope===scope&&r.status==='pending'&&provider.validUrl(r.url)?r.url:undefined}
   })
 }
 function settle(row,proof){
  const draft=JSON.parse(row.draft)
  if(proof.ref!==row.ref||proof.remote!==row.remote||proof.currency!=='BRL'||proof.amount!==draft.total){
   sql("UPDATE checkout SET status='review',url=NULL WHERE ref=? AND status='pending'").run(row.ref)
   return
  }
  db.exec('BEGIN IMMEDIATE')
  try{
   if(!sql("SELECT 1 FROM checkout WHERE ref=? AND status='pending'").get(row.ref)){
    db.exec('ROLLBACK');return
   }
   const state=JSON.parse(sql('SELECT data FROM state WHERE id=1').get().data)
   const ticket=issue(state,draft,row.token,draft.total)
   sql('UPDATE state SET data=? WHERE id=1').run(JSON.stringify(state))
   sql("UPDATE checkout SET status='paid',ticket=?,url=NULL WHERE ref=?").run(ticket,row.ref)
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
  notify()
 }
 let busy=false
 async function tick(){
  if(!provider||busy)return
  busy=true
  try{
   sql("UPDATE checkout SET status='review' WHERE status='creating' AND due<?").run(now()-60000)
   const row=sql("SELECT * FROM checkout WHERE scope=? AND status IN ('queued','pending') AND due<=? ORDER BY due LIMIT 1").get(scope,now())
   if(!row)return
   if(row.status==='queued'){
    if(now()-row.created>300000){sql("UPDATE checkout SET status='expired' WHERE ref=?").run(row.ref);return}
    if(!sql("UPDATE checkout SET status='creating',due=? WHERE ref=? AND status='queued'").run(now(),row.ref).changes)return
    try{
     const session=await provider.create(row.ref,JSON.parse(row.draft))
     if(!session.remote||!provider.validUrl(session.url))throw Error('Invalid session')
     sql("UPDATE checkout SET status='pending',remote=?,url=?,due=? WHERE ref=?").run(session.remote,session.url,now(),row.ref)
    }catch{sql("UPDATE checkout SET status='review' WHERE ref=?").run(row.ref)}
    return
   }
   sql("UPDATE checkout SET due=? WHERE ref=?").run(now()+6000,row.ref)
   const proof=await provider.query(row.remote,row.ref)
   if(proof.ref!==row.ref||proof.remote!==row.remote){sql("UPDATE checkout SET status='review',url=NULL WHERE ref=? AND status='pending'").run(row.ref);return}
   if(proof.status==='paid')settle(row,proof)
   else if(['expired','failed','review'].includes(proof.status))
    sql("UPDATE checkout SET status=?,url=NULL WHERE ref=? AND status='pending'").run(proof.status,row.ref)
  }finally{busy=false}
 }
 return {existing,reserve,list,tick,start(){
  if(!provider)return
  const timer=setInterval(()=>tick().catch(()=>console.error('Falha ao consultar pagamento.')),1000)
  timer.unref()
  return ()=>clearInterval(timer)
 }}
}
module.exports=payments
