const {createHash}=require('node:crypto')
function config(env){
  if(!env.WA_MODE||env.WA_MODE==='preview')return null
  const {WA_MODE:mode,WA_VERSION:version,WA_PHONE_ID:id,WA_TOKEN:token,WA_TEST_TO:recipient}=env
  if(!['test','live'].includes(mode)||!/^v\d+\.\d+$/.test(version)||!/^\d{5,30}$/.test(id)||
    !token||/\s/.test(token)||(mode==='test'&&!/^55\d{11}$/.test(recipient)))
    throw Error('Configuracao WhatsApp incompleta. Confira o guia WHATSAPP.md.')
  return {version,id,token,recipient:mode==='test'?recipient:null,mode}
}
const fingerprint=p=>createHash('sha256').update(JSON.stringify([p.phone,p.changedAt])).digest('hex')
function outbox(db,cfg,send=fetch,now=Date.now){
  db.exec("CREATE TABLE IF NOT EXISTS wa_queue(ticket TEXT,event TEXT,profile TEXT,scope TEXT,created INTEGER,status TEXT,due INTEGER,tries INTEGER DEFAULT 0,provider TEXT,PRIMARY KEY(ticket,event)); CREATE INDEX IF NOT EXISTS wa_pending ON wa_queue(status,due)")
  const scope=cfg&&createHash('sha256').update(JSON.stringify([cfg.mode,cfg.id,cfg.recipient])).digest('hex')
  function enqueue(ticket,event,p){
    if(!cfg||p.consent!==true||!/^\d{11}$/.test(p.phone))return
    if(cfg.recipient&&cfg.recipient!=='55'+p.phone)return
    db.prepare("INSERT OR IGNORE INTO wa_queue(ticket,event,profile,scope,created,status,due) VALUES(?,?,?,?,?,'pending',?)").run(ticket,event,fingerprint(p),scope,now(),now())
  }
  let busy=false
  async function tick(){
    if(busy||!cfg)return
    busy=true
    try{
      db.prepare("UPDATE wa_queue SET status='unknown' WHERE status='sending' AND due<?").run(now()-60000)
      const q=db.prepare("UPDATE wa_queue SET status='sending',due=?,tries=tries+1 WHERE rowid=(SELECT rowid FROM wa_queue WHERE status='pending' AND due<=? ORDER BY due,rowid LIMIT 1) RETURNING *").get(now(),now())
      if(!q)return
      function finish(status,wait=0,id=null){
        db.prepare("UPDATE wa_queue SET status=?,due=?,provider=? WHERE ticket=? AND event=? AND status='sending'").run(status,now()+wait,id,q.ticket,q.event)
      }
      const o=JSON.parse(db.prepare('SELECT data FROM orders WHERE ticket=?').get(q.ticket)?.data||'null')
      const p=JSON.parse(db.prepare('SELECT details FROM profiles WHERE uid=?').get(o?.uid??-1)?.details||'{}')
      const ready=q.event==='Pronto'
      if(!o||scope!==q.scope||now()-q.created>900000||p.consent!==true||fingerprint(p)!==q.profile||
        (ready?o.stage!==2:o.stage>=2))return finish('skipped')
      const place=JSON.parse(db.prepare('SELECT data FROM state WHERE id=1').get().data).places[o.place]
      const body={messaging_product:'whatsapp',to:'55'+p.phone,type:'template',template:{
        name:ready?'campeao_pronto':'campeao_confirmado',language:{code:'pt_BR'},
        components:[{type:'body',parameters:[q.ticket,place.replace(/\s+/g,' ')].map(text=>({type:'text',text}))}]}}
      try{
        const res=await send('https://graph.facebook.com/'+cfg.version+'/'+cfg.id+'/messages',{
          method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
          headers:{Authorization:'Bearer '+cfg.token,'Content-Type':'application/json'},body:JSON.stringify(body)})
        if(res.status===429&&q.tries<4){
          const after=Number(res.headers.get('retry-after'))
          return finish('pending',Math.max(15000*2**(q.tries-1),Number.isFinite(after)?Math.min(after,900)*1000:0))
        }
        if(!res.ok)return finish(res.status>=500||res.status===408?'unknown':'failed')
        const id=(await res.json()).messages?.[0]?.id
        return typeof id==='string'&&id?finish('accepted',0,id):finish('unknown')
      }catch{return finish('unknown')}
    }finally{busy=false}
  }
  return {enqueue,tick,start(){
    if(!cfg)return
    const handle=setInterval(()=>tick().catch(()=>console.error('Falha na fila WhatsApp.')),1000)
    handle.unref()
    return ()=>clearInterval(handle)
  }}
}
module.exports={config,outbox}
