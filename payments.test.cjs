const assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')
const payments=require('./payments.cjs')
const db=new DatabaseSync(':memory:')
db.exec("CREATE TABLE state(id INTEGER PRIMARY KEY,data TEXT); INSERT INTO state VALUES(1,'{}');CREATE TABLE tickets(ref TEXT UNIQUE, paid INTEGER)")
let time=0,created=0,sent=0,proof,fail=false
const provider={
 scope:'fixture',
 validUrl:u=>u==='https://example.invalid/test',
 async create(ref,draft){
  created++
  if(fail)throw Error('Timeout')
  proof={ref,remote:'pay-'+ref,status:'pending',currency:'BRL',amount:draft.total}
  return {remote:proof.remote,url:'https://example.invalid/test'}
 },
 async query(){return proof}
}
function open(){
 return payments(db,provider,(s,d,key,value)=>{
  db.prepare('INSERT INTO tickets VALUES(?,?)').run(key,value)
  s.counter=(s.counter||0)+1
  return 'C'+s.counter
 },()=>sent++,()=>time)
}
const draft={uid:1,pay:'Pix',total:1990,origin:'C'}
;(async()=>{
 let q=open()
 const a=q.reserve(draft,'first')
 assert.deepEqual(q.reserve(draft,'first').checkout,a.checkout)
 assert.throws(()=>q.reserve(draft,'second'))
 assert.throws(()=>q.existing(2,'first'))
 assert.throws(()=>payments(db,null).reserve({...draft,uid:8},'disabled'))
 await Promise.all([q.tick(),q.tick()])
 assert.equal(created,1)
 assert.equal(q.list(2,false).length,0)
 assert.equal(q.list(null,true)[0].url,undefined)
 assert.equal(q.list(1,false)[0].url,'https://example.invalid/test')
 await q.tick()
 assert.equal(sent,0)
 q=open()
 time+=7000;proof.status='paid'
 await Promise.all([q.tick(),q.tick()])
 assert.equal(sent,1)
 assert.equal(q.existing(1,'first').ticket,'C1')
 assert.equal(db.prepare('SELECT paid FROM tickets').get().paid,1990)
 let uid=1
 for(const bad of [{amount:1991},{ref:'other'},{currency:'USD'},{remote:'other'}]){
  uid++
  q.reserve({...draft,uid},'wrong'+uid)
  await q.tick();Object.assign(proof,bad,{status:'paid'});await q.tick()
  assert.equal(q.list(uid,false)[0].status,'review')
 }
 fail=true;q.reserve({...draft,uid:9},'lost');await q.tick();await q.tick()
 assert.equal(q.list(9,false)[0].status,'review')
 assert.equal(sent,1);assert.equal(created,6)
 console.log('OK checkout: isolation, restart, duplicates, totals, currency, identifiers, timeout')
})()
