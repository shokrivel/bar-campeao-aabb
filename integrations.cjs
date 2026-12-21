function previews(db,config=null,send,now){
  const queue=require('./whatsapp.cjs').outbox(db,config,send,now)
  db.exec(`CREATE TABLE IF NOT EXISTS notification_previews(
    ticket TEXT NOT NULL, event TEXT NOT NULL, channel TEXT NOT NULL,
    created INTEGER NOT NULL, message TEXT NOT NULL,
    PRIMARY KEY(ticket,event,channel))`)
  const write=db.prepare('INSERT OR IGNORE INTO notification_previews VALUES(?,?,?,?,?)')
  const lookup=db.prepare('SELECT details FROM profiles WHERE uid=?')
  const recent=db.prepare("SELECT n.*,COALESCE(q.status,'preview') AS status FROM notification_previews n LEFT JOIN wa_queue q ON n.channel='WhatsApp' AND q.ticket=n.ticket AND q.event=n.event ORDER BY n.rowid DESC LIMIT 20")
  function record(order,places){
    if(![0,2].includes(order.stage))return
    const profile=JSON.parse(lookup.get(order.uid)?.details||'{}')
    const ready=order.stage===2
    const event=ready?'Pronto':'Confirmado'
    const text=(ready?'Seu pedido '+order.ticket+' está pronto!':'Recebemos seu pedido '+order.ticket+'.')+' Destino: '+places[order.place]+'.'
    const time=Date.now()
    if(profile.consent===true&&profile.phone&&write.run(order.ticket,event,'WhatsApp',time,text).changes)queue.enqueue(order.ticket,event,profile)
    if(ready)write.run(order.ticket,event,'Push',time,text)
  }
  return {record,queue,recent:()=>recent.all()}
}

// Isolated provider contract for checkout tests. Amounts are in centavos.
function simulatedGateway(){
  const charges=new Map()
  function find(key){
    if(!charges.has(key))throw Error('Cobrança de teste desconhecida')
    return charges.get(key)
  }
  function transition(key,next){
    const charge=find(key)
    if(charge.status===next)return {...charge}
    const allowed={pending:['approved','declined','cancelled'],approved:['refunded']}
    if(!allowed[charge.status]?.includes(next))throw Error('Transição indisponível')
    charge.status=next
    return {...charge}
  }
  return {
    create({key,amount}){
      if(typeof key!=='string'||!key.trim()||!Number.isSafeInteger(amount)||amount<=0)throw Error('Dados inválidos')
      if(!charges.has(key))charges.set(key,{key,amount,currency:'BRL',status:'pending'})
      if(find(key).amount!==amount)throw Error('Valor diferente para a mesma chave')
      return {...find(key)}
    },
    query:key=>({...find(key)}),
    settle:(key,approved)=>transition(key,approved===true?'approved':'declined'),
    cancel:key=>transition(key,'cancelled'),
    refund:key=>transition(key,'refunded')
  }
}
module.exports={previews,simulatedGateway}
