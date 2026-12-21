const assert=require('node:assert/strict')
const crypto=require('node:crypto')
const {DatabaseSync}=require('node:sqlite')
const db=new DatabaseSync(':memory:')
const create=require('./accounts.cjs')
let service=create(db)
function client(localClientOnly=false){
 const req={headers:{},localClientOnly}
 const res={setHeader(name,value){if(name==='Set-Cookie')req.headers.cookie=value.split(';')[0]}}
 return (action,data={})=>action==='state'?service.state(req):service.handle(req,res,{action,...data})
}
const a=client(),b=client(),lan=client(true)
const username='fixture'
service.provision(username)
assert.throws(()=>service.provision('other'))
const pin=service.moderator
const pass=crypto.randomUUID()
const activate={username,pass,confirm:pass,pin}
assert.throws(()=>a('staff',{pin}))
assert.throws(()=>lan('moderatorActivate',activate))
assert.throws(()=>a('moderatorActivate',{...activate,pin:'wrong'}))
assert.throws(()=>a('moderatorActivate',{...activate,confirm:'wrong'}))
assert.equal(a('moderatorActivate',activate).role,'moderador')
assert.throws(()=>b('moderatorActivate',activate))
assert.throws(()=>b('staff',{pin}))
assert.throws(()=>lan('moderatorLogin',{username,pass}))
assert.equal(b('moderatorLogin',{username,pass}).role,'moderador')
const next=crypto.randomUUID()
a('moderatorPassword',{current:pass,pass:next,confirm:next})
assert.equal(a('state').role,'')
assert.equal(b('state').role,'')
service=create(db)
assert.throws(()=>a('moderatorLogin',{username,pass}))
assert.equal(a('moderatorLogin',{username,pass:next}).role,'moderador')
assert(!db.prepare('SELECT hash FROM moderator_account').get().hash.includes(next))
console.log('OK: activation, PIN disabled, local access, password rotation and persistence')
