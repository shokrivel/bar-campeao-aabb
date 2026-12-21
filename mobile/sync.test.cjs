const assert=require('node:assert/strict')
const {poll,newlyReady}=require('./sync')
const orders=['C1','C2','B1','P1'].map(ticket=>({ticket,stage:2}))
assert.deepEqual(newlyReady({C1:0,C2:1,B1:2},orders),orders.slice(0,2))
assert.deepEqual(newlyReady({},orders),[])
;(async()=>{
 let next,resolve,delay
 const clock={setTimeout(fn,d){next=fn;delay=d},clearTimeout(){next=null}}
 const stop=poll(()=>new Promise(r=>resolve=r),3000,clock)
 assert.equal(next,undefined)
 for(const expected of [6000,12000,24000,30000,3000]){
   resolve(expected===3000)
   await Promise.resolve()
   assert.equal(delay,expected)
   next()
 }
 stop();resolve(true);await Promise.resolve()
 assert.equal(next,null)
 console.log('OK: polling, recovery, cancellation, ready transitions')
})()
