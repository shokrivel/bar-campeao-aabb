function poll(task,base,clock=globalThis){
  let stopped=false,timer,failures=0
  async function tick(){
    const ok=await task()
    if(stopped)return
    failures=ok===false?Math.min(4,failures+1):0
    timer=clock.setTimeout(tick,Math.min(30000,base*2**failures))
  }
  tick()
  return ()=>{stopped=true;clock.clearTimeout(timer)}
}
function newlyReady(before,orders){
  return orders.filter(o=>o.stage===2&&[0,1].includes(before[o.ticket]))
}
module.exports={poll,newlyReady}
