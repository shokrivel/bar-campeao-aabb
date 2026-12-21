const assert=require('node:assert/strict')
const crypto=require('node:crypto')
process.env.TEST_DB=':memory:'
process.env.CLUBE_PIN=crypto.randomUUID()
let proof,worker
const provider={
 mode:'live',async check(){return ['Pix']},scope:'unit-test',validUrl:u=>u==='https://example.invalid/pay',
 async create(ref,draft){
  assert.equal(draft.total,2100)
  proof={ref,remote:'test-1',currency:'BRL',amount:2100,status:'paid'}
  return {remote:proof.remote,url:'https://example.invalid/pay'}
 },
 async query(){return proof}
}
require('./payment-provider.cjs')
require.cache[require.resolve('./payment-provider.cjs')].exports=()=>provider
const factory=require('./payments.cjs')
require.cache[require.resolve('./payments.cjs')].exports=(...args)=>worker=factory(...args)
const server=require('./server.cjs')
function fetch(url,opts){return new Promise(resolve=>{
let req=require('node:stream').Readable.from([opts.body]);Object.assign(req,{url:'/api',method:'POST',headers:{...opts.headers,host:'127.0.0.1:3988'}})
let h=new Map();server.emit('request',req,{setHeader(k,v){h.set(k.toLowerCase(),v)},end(raw){resolve({headers:h,ok:!this.statusCode,json:()=>JSON.parse(raw)})}})})}
function client(){let cookie='';return async(action,data={},fail=false)=>{let r=await fetch('http://127.0.0.1:3988/api',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({action,...data})});if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];let o=await r.json();assert.equal(r.ok,!fail,action+JSON.stringify(o.error));return o}}
;(async()=>{
 const phone=client(),admin=client()
 await phone('register',{email:'test@example.org',name:'Cliente Teste',nick:'Teste',cpf:'12345678909',phone:'11900000000',pass:crypto.randomUUID(),consent:true})
 await admin('staff',{pin:process.env.CLUBE_PIN})
 const order={pay:'Pix',token:crypto.randomUUID(),cart:{'BEB-001':2},tip:300,person:'Ana',place:'C',total:2100,paid:2100}
 await phone('buy',{...order,total:2000},true)
 assert.equal((await phone('state')).gateway,undefined)
 await phone('gatewayProbe',{},true)
 await phone('gatewaySave',{revision:0,methods:['Pix']},true)
 await admin('gatewaySave',{revision:0,methods:['Pix']},true)
 await admin('gatewayProbe')
 await admin('gatewaySave',{revision:0,methods:['Cartao']},true)
 await admin('gatewaySave',{revision:0,methods:['Pix']})
 await admin('gatewaySave',{revision:0,methods:[]},true)
 await phone('buy',{...order,total:2000},true)
 const result=await phone('buy',order)
 assert.ok(result.checkout)
 assert.equal(result.ticket,undefined)
 assert.equal((await phone('buy',order)).checkout,result.checkout)
 await worker.tick()
 await admin('gatewaySave',{revision:1,methods:[]})
 assert.deepEqual((await phone('state')).online,[])
 await phone('buy',{...order,token:crypto.randomUUID()},true)
 const waiting=await admin('state')
 assert.equal(waiting.orders.length,0)
 assert.equal(waiting.previews.length,0)
 assert.equal(waiting.checkouts[0].url,undefined)
 assert.equal((await phone('state')).checkouts[0].url,'https://example.invalid/pay')
 await worker.tick()
 const ready=await admin('state')
 assert.equal(ready.orders.length,1)
 assert.equal(ready.orders[0].paid,2100)
 assert.equal(ready.orders[0].ticket,'C1')
 assert.equal(ready.previews.length,1)
 assert.equal((await phone('buy',order)).ticket,'C1')
 await admin('receive',{ticket:'C1',paid:2100,value:100},true)
 console.log('OK: hosted checkout to kitchen only after verified payment')
})()
