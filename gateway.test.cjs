const assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')
const make=require('./payment-provider.cjs')
const env={GATEWAY_API:'https://api.example.invalid',GATEWAY_CHECKOUT:'https://pay.example.invalid',GATEWAY_ACCOUNT:'club',GATEWAY_MODE:'sandbox',GATEWAY_TOKEN:'fixture-token'}
const db=new DatabaseSync(':memory:')
require('./payments.cjs')(db,null)
let calls=[],remote={currency:'BRL',methods:['Pix','Cartao','Fiado']}
const send=async(url,opts)=>{
 calls.push({url,opts})
 return Response.json({account:'club',mode:env.GATEWAY_MODE,...remote})
}
;(async()=>{
 assert.equal(make({}),null)
 assert.throws(()=>make({...env,GATEWAY_API:'http://api.example.invalid'}))
 const demo=make(env,send)
 const test=require('./gateway-controls.cjs')(db,demo)
 await test.probe()
 assert.deepEqual(test.info().verified,['Pix','Cartao'])
 assert.throws(()=>test.update({methods:['Pix'],revision:0}))
 await assert.rejects(demo.create('ref',{}))
 assert.equal(calls.length,1)
 env.GATEWAY_MODE='live'
 const live=make(env,send)
 const panel=require('./gateway-controls.cjs')(db,live)
 remote.account='other'
 await assert.rejects(panel.probe())
 delete remote.account
 await panel.probe()
 panel.update({revision:0,methods:['Pix']})
 assert.deepEqual(panel.enabled(),['Pix'])
 assert(!JSON.stringify(panel.info()).includes(env.GATEWAY_TOKEN))
 assert.deepEqual(require('./gateway-controls.cjs')(db,make({...env,GATEWAY_ACCOUNT:'other'},send)).enabled(),[])
 assert.equal(live.validUrl('https://pay.example.invalid.bad.invalid'),false)
 assert.equal(live.validUrl('https://user@pay.example.invalid'),false)
 remote={remote:'pay1',ref:'ref1',url:'https://pay.example.invalid/checkout'}
 await live.create('ref1',{total:1350,pay:'Pix',nick:'private'})
 const last=calls.at(-1)
 assert.equal(last.opts.headers['Idempotency-Key'],'ref1')
 assert.deepEqual(JSON.parse(last.opts.body),{ref:'ref1',amount:1350,currency:'BRL',method:'Pix'})
 remote={...remote,status:'paid',amount:1350,currency:'BRL'}
 assert.equal((await live.query('pay1')).status,'paid')
 assert.equal(calls.at(-1).url,env.GATEWAY_API+'/v1/checkouts/pay1')
 panel.update({revision:1,methods:[]})
 assert.deepEqual(panel.enabled(),[])
 console.log('OK gateway: configuration, isolation, permissions, activation, hosted URL, credentials, pause')
})()
