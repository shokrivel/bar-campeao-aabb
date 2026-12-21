const assert=require('node:assert/strict')
const crypto=require('node:crypto')
process.env.TEST_DB=':memory:'
process.env.CLUBE_PIN=crypto.randomUUID()
const server=require('./server.cjs')
function session(){
  let cookie=''
  return async (action,data={},expected=200)=>{
    if(action==='stream')return fetch('http://127.0.0.1:'+server.address().port+'/kitchen-events',{headers:{cookie},signal:AbortSignal.timeout(10000)})
    const response=await fetch('http://127.0.0.1:'+server.address().port+'/api',{
      method:'POST',headers:{cookie,'Content-Type':'application/json; charset=utf-8'},
      body:JSON.stringify({action,...data})
    })
    const set=response.headers.get('set-cookie')
    if(set)cookie=set.split(';')[0]
    const out=await response.json()
    assert.equal(response.status,expected,action+' '+(out.error||''))
    return out
  }
}
async function verify(){
 const phone=session(),panel=session(),kitchen=session()
 await phone('register',{email:'mobile@example.org',name:'Cliente Teste',nick:'Teste',cpf:'12345678909',phone:'11900000000',pass:crypto.randomUUID(),consent:true})
 await panel('staff',{pin:process.env.CLUBE_PIN})
 const employee={name:'Cozinha',email:'kitchen@example.org',pass:crypto.randomUUID()}
 await panel('employeeCreate',employee)
 await kitchen('employeeLogin',employee)
 const buy={token:crypto.randomUUID(),cart:{'BEB-001':2},total:2100,tip:300,person:'Ana',place:'C',pay:'Presencial'}
 assert.equal((await phone('stream')).status,403)
 const stream=await kitchen('stream')
 assert.equal(stream.status,200)
 const reader=stream.body.getReader()
 assert.match(new TextDecoder().decode((await reader.read()).value),/connected/)
 for(const pay of ['Pix','Cartao'])await phone('buy',{...buy,pay,paid:2100,status:'paid'},400)
 assert.deepEqual((await phone('state')).online,[])
 const order=await phone('buy',buy)
 assert.equal(order.ticket,'C1')
 assert.equal(new TextDecoder().decode((await reader.read()).value).trim(),'data: refresh')
 await reader.cancel()
 assert.deepEqual(await phone('buy',buy),order)
 assert.equal((await kitchen('state')).orders.length,1)
 await phone('move',{...order,place:'B'})
 assert.equal((await kitchen('state')).orders[0].place,'B')
 await phone('next',{...order,stage:0},400)
 await kitchen('next',{...order,stage:0})
 await kitchen('next',{...order,stage:1})
 const state=await phone('state')
 assert.equal(state.orders[0].stage,2)
 assert.equal(state.orders[0].ticket,'C1')
 assert.equal((await panel('state')).previews.length,3)
 await kitchen('next',{...order,stage:2})
 await phone('move',{...order,place:'C'},400)
 await kitchen('next',{...order,stage:3})
 assert.equal((await phone('state')).orders[0].stage,4)
 const denied={...buy,pay:'Fiado',token:crypto.randomUUID()}
 await phone('buy',denied,400)
 const id=(await panel('state')).users[0].id
 await kitchen('credit',{id,credit:true},400)
 await panel('credit',{id,credit:true})
 assert.equal((await phone('buy',denied)).ticket,'C2')
 await panel('credit',{id,credit:false})
 await phone('buy',{...denied,token:crypto.randomUUID()},400)
 const batch=Array.from({length:20},(_,i)=>({...buy,place:i%2?'C':'B',token:crypto.randomUUID()}))
 const responses=await Promise.all([...batch,...batch].map(b=>phone('buy',b)))
 assert.deepEqual(responses.slice(0,20),responses.slice(20))
 assert.deepEqual(new Set(responses.map(r=>r.ticket)),new Set(batch.map((b,i)=>b.place+(Math.floor(i/2)+(i%2?3:1)))))
 assert.equal((await kitchen('state')).orders.length,22)
 console.log('HTTP OK: independent client, moderator and kitchen sessions; order C1 delivered at B')
}
server.listen(0,'127.0.0.1',()=>verify().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{server.closeAllConnections();server.close()}))
