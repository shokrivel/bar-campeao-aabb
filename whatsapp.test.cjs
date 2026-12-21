const assert=require('node:assert/strict')
const {config}=require('./whatsapp.cjs')
const {previews}=require('./integrations.cjs')
const {DatabaseSync}=require('node:sqlite')
assert.equal(config({}),null)
assert.throws(()=>config({WA_MODE:'live'}))
const env={WA_MODE:'test',WA_TEST_TO:'5511900000000',WA_TOKEN:'secret',WA_PHONE_ID:'123456',WA_VERSION:'v23.0'}
const cfg=config(env)
async function check(){
 const db=new DatabaseSync(':memory:')
 db.exec('CREATE TABLE orders(ticket TEXT PRIMARY KEY,data TEXT); CREATE TABLE profiles(uid INTEGER PRIMARY KEY,details TEXT); CREATE TABLE state(id INTEGER,data TEXT)')
 const places={C:'Churrasqueira',B:'Bar'}
 db.prepare('INSERT INTO state VALUES(1,?)').run(JSON.stringify({places}))
 let time=1000,code=200,calls=[]
 const p={consent:true,phone:'11900000000',changedAt:1}
 const profile=()=>db.prepare('REPLACE INTO profiles VALUES(1,?)').run(JSON.stringify(p))
 profile()
 async function send(url,opts){
  calls.push({url,body:JSON.parse(opts.body),auth:opts.headers.Authorization})
  if(!code)throw Error('timeout')
  return new Response(JSON.stringify({messages:[{id:'wamid.test'}]}),{status:code})
 }
 const create=()=>previews(db,cfg,send,()=>time)
 let n=create()
 function record(ticket,stage=0,place='C'){
  const o={uid:1,ticket,stage,place}
  db.prepare('REPLACE INTO orders VALUES(?,?)').run(ticket,JSON.stringify(o))
  n.record(o,places)
 }
 const status=t=>n.recent().find(x=>x.ticket===t&&x.channel==='WhatsApp')?.status
 record('C1');record('C1')
 n=create()
 await Promise.all([n.queue.tick(),n.queue.tick()])
 assert.equal(calls.length,1)
 assert.equal(status('C1'),'accepted')
 assert.equal(calls[0].url,'https://graph.facebook.com/v23.0/123456/messages')
 assert.equal(calls[0].auth,'Bearer secret')
 assert.equal(calls[0].body.to,env.WA_TEST_TO)
 assert.equal(calls[0].body.template.name,'campeao_confirmado')
 record('C1',2,'B');await n.queue.tick()
 assert.equal(calls[1].body.template.name,'campeao_pronto')
 assert.deepEqual(calls[1].body.template.components[0].parameters.map(x=>x.text),['C1','Bar'])
 record('C2');p.consent=false;profile();await n.queue.tick()
 assert.equal(status('C2'),'skipped')
 record('C3');assert.equal(status('C3'),undefined)
 p.consent=true;profile();record('C4');p.phone='11900000001';profile();await n.queue.tick()
 assert.equal(status('C4'),'skipped')
 record('C5');assert.equal(status('C5'),'preview')
 p.phone='11900000000';profile();record('C6');record('C6',5);await n.queue.tick()
 assert.equal(status('C6'),'skipped')
 assert.equal(calls.length,2)
 code=429;record('C7');await n.queue.tick();await n.queue.tick()
 assert.equal(calls.length,3)
 time+=15000;code=200;await n.queue.tick();assert.equal(status('C7'),'accepted')
 code=0;record('C8');await n.queue.tick();await n.queue.tick()
 assert.equal(status('C8'),'unknown');assert.equal(calls.length,5)
 code=400;record('C9');await n.queue.tick();assert.equal(status('C9'),'failed')
 record('C10');time+=900001;await n.queue.tick();assert.equal(status('C10'),'skipped')
 assert(!JSON.stringify(n.recent()).includes(p.phone))
 assert(!JSON.stringify(n.recent()).includes(env.WA_TOKEN))
 db.close()
 console.log('OK WhatsApp: templates, destination, consent, cancellation, test recipient, retries, timeout, expiry')
}
check()
