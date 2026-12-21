const {reverse}=require('./usb.cjs')
const assert=require('node:assert/strict')
let calls=[]
function bridge(list,devices='demo\tdevice\n'){
 return args=>{calls.push(args);return args[0]==='devices'?devices:list}
}
assert.throws(()=>reverse(bridge('','')))
assert.throws(()=>reverse(bridge('','a\tdevice\nb\tdevice')))
assert.throws(()=>reverse(bridge('','a\tunauthorized')))
assert.throws(()=>reverse(bridge('UsbFfs tcp:3877 tcp:9000')))
assert.equal(reverse(bridge('UsbFfs tcp:3877 tcp:3877')),false)
assert.equal(reverse(bridge('')),true)
assert.deepEqual(calls.at(-1),['-d','reverse','--no-rebind','tcp:3877','tcp:3877'])
console.log('OK: estados de conexão USB simulados')
