const assert=require('node:assert/strict')
const fs=require('node:fs'),https=require('node:https'),crypto=require('node:crypto'),path=require('node:path')
process.env.TEST_DB=':memory:'
const server=require('./server.cjs'),endpoint=require('./mobile/endpoint')
const {create}=require('./lan.cjs')
assert.equal(endpoint('192.168.1.12'),'https://192.168.1.12:8443/api')
for(const invalid of ['8.8.8.8','0.0.0.0','192.168.1.256','172.32.0.1','127.0.0.1','10.01.1.1','10.1.1.1/a'])assert.throws(()=>endpoint(invalid))
const dir=process.env.TEST_TLS||'.private'
const read=f=>fs.readFileSync(path.resolve(dir,f))
const cert=read('test.pem'),key=read('test.key')
const ca=process.env.TEST_TLS?read('ca.pem'):fs.readFileSync('mobile/club-ca.cer')
const x=new crypto.X509Certificate(cert)
assert(x.verify(new crypto.X509Certificate(ca).publicKey))
assert(x.checkPrivateKey(crypto.createPrivateKey(key)))
const code='12345678',host='127.0.0.1:8443'
const listener=create({key,cert,host,code,handler:server.listeners('request')[0]})
if(!process.env.TEST_TLS){
 console.log('OK: endpoint e certificado do PC. Testes de rede separados na CI.')
}else{
 function phone(){
  let cookie=''
  return (action,data={},pair=code)=>new Promise((resolve,reject)=>{
    const req=https.request({host:'127.0.0.1',port:listener.address().port,path:'/api',ca,method:'POST',
      headers:{host,cookie,'X-Club-Pair':pair,'Content-Type':'application/json'}},res=>{
      let raw='';res.setEncoding('utf8')
      if(res.headers['set-cookie']){
        const value=res.headers['set-cookie'][0]
        assert.match(value,/; Secure/)
        cookie=value.split(';')[0]
      }
      res.on('data',b=>raw+=b).on('end',()=>resolve({status:res.statusCode,...JSON.parse(raw)}))
    })
    req.on('error',reject);req.end(JSON.stringify({...data,action}))
  })
 }
 async function run(){
   const one=phone(),two=phone()
   assert.equal((await one('state',{},'00000000')).status,403)
   assert.equal((await one('staff',{pin:server.moderatorCode})).status,400)
   const reg={name:'Test Local',nick:'A',email:'user@example.org',pass:crypto.randomUUID(),cpf:'12345678909',phone:'11900000000'}
   assert.equal((await one('register',reg)).role,'cliente')
   assert.equal((await two('register',{...reg,email:'other@example.org'})).role,'cliente')
   const req={cart:{'BEB-001':1},total:900,tip:0,pay:'Presencial',place:'C'}
   const orders=await Promise.all([one('buy',{...req,token:crypto.randomUUID()}),two('buy',{...req,token:crypto.randomUUID()})])
   assert.deepEqual(orders.map(o=>o.ticket).sort(),['C1','C2'])
   assert.equal((await one('state')).orders.length,1)
   assert.equal((await two('state')).orders.length,1)
   assert.equal((await one('move',{ticket:orders[1].ticket,place:'B'})).status,400)
   console.log('HTTPS OK: paired sessions, secure cookie, admin blocked, isolated orders')
 }
 listener.listen(0,'127.0.0.1',()=>run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>listener.close()))
}
