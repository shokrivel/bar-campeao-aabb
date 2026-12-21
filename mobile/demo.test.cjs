const assert=require('node:assert/strict')
const demo=require('./demo')()
;(async()=>{
 const buy={token:'1',place:'C',cart:{'BEB-001':2},tip:300,person:'Ana',total:2100}
 await assert.rejects(demo('buy',{...buy,total:1}))
 const order=await demo('buy',buy)
 assert.equal(order.ticket,'C1')
 assert.deepEqual(await demo('buy',buy),order)
 await demo('move',{...order,place:'B'})
 assert.equal((await demo('buy',{...buy,token:'2',place:'B'})).ticket,'B1')
 for(let stage=0;stage<4;stage++)await demo('advance',{...order,stage})
 const o=(await demo('state')).orders[1]
 assert.equal(o.ticket,'C1');assert.equal(o.place,'B');assert.equal(o.stage,4)
 assert.equal(o.history.length,5)
 await assert.rejects(demo('move',{...order,place:'P'}))
 await assert.rejects(demo('login'))
 console.log('OK: compra de demonstração, descontos, gorjeta, senha e entrega')
})()
