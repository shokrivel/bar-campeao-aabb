const assert=require('node:assert/strict'),cp=require('node:child_process')
Object.assign(process.env,{TEST_DB:':memory:',CLUBE_PIN:'111111',EQUIPE_PIN:'222222'})
const server=require('./server.cjs')
function fetch(url,opts){return new Promise(resolve=>{
let req=require('node:stream').Readable.from([opts.body]);Object.assign(req,{url:'/api',method:'POST',headers:{...opts.headers,host:'127.0.0.1:3988'}})
let h=new Map();server.emit('request',req,{setHeader(k,v){h.set(k.toLowerCase(),v)},end(raw){resolve({headers:h,ok:!this.statusCode,json:()=>JSON.parse(raw)})}})})}
function client(){let cookie='';return async(action,data={},fail=false)=>{let r=await fetch('http://127.0.0.1:3988/api',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({action,...data})});if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];let o=await r.json();assert.equal(r.ok,!fail,action+JSON.stringify(o.error));return o}}
;(async()=>{
let a=client(),b=client(),m=client(),e=client(),reg={email:'a@example.org',pass:'abcd1234',name:'Cliente A',nick:'A'}
await a('register',reg);await b('register',{...reg,email:'b@example.org'});await m('staff',{pin:'111111'});await e('staff',{pin:'222222'})
let buy={cart:{'BEB-001':2},place:'C',token:crypto.randomUUID(),total:2100,tip:300,person:'Ana',pay:'Fiado'}
await a('buy',buy,true);await e('credit',{id:1,credit:true},true);await m('credit',{id:1,credit:true})
let one=await a('buy',buy);assert.equal(one.ticket,'C1');assert.deepEqual(await a('buy',buy),one)
await b('move',{...one,place:'B'},true);await a('move',{...one,place:'B'})
await e('next',{...one,stage:0});await e('next',{...one,stage:1})
let o=(await a('state')).orders[0];assert.equal(o.stage,2);assert.deepEqual(o.history.map(h=>h.stage),[0,1,2]);await e('next',{...one,stage:1},true);assert.equal((await a('state')).orders[0].history.length,3);assert.equal(o.place,'B');assert.equal(o.ticket,'C1')
await m('receive',{...one,value:1000,paid:0});await m('receive',{...one,value:1000,paid:0},true)
await a('message',{text:'teste'});for(let user of [e,b])assert.equal((await user('state')).messages.length,0)
let msg=(await m('state')).messages[0];await m('reply',{id:msg.id,text:'ok'});assert.equal((await a('state')).messages[0].reply,'ok')
let all=await Promise.all(Array.from({length:70},(_,i)=>a('buy',{...buy,place:i<50?'C':'B',token:crypto.randomUUID()})))
let codes=new Set(all.map(x=>x.ticket));assert.equal(codes.size,70);assert(codes.has('B1')&&codes.has('B20')&&codes.has('C51'))
let ps=(await m('state')).products;await m('products',{rows:[ps[0],ps[0]]},true);await m('products',{rows:ps});assert((await m('export')).xlsx.startsWith('UEs'))

const {display}=require('./banners.cjs')
let schedule={banners:[{title:'A',subtitle:'B',enabled:true,start:100,end:200}]}
assert.equal(display(schedule,true,99).bannerAdmin[0].status,'Agendado')
assert.deepEqual(display(schedule,false,100).banners,['A|B'])
assert.equal(display(schedule,true,200).bannerAdmin[0].status,'Encerrado')
assert.equal(display(schedule,false,200).banners.length,1)
const campaign={mode:'save',title:'Novidade',subtitle:'Teste',enabled:true,start:null,end:null}
await a('banner',campaign,true);await e('banner',campaign,true)
await m('banner',{...campaign,start:200,end:100},true)
await m('banner',{...campaign,start:Date.now()+3600000})
let saved=(await m('state')).bannerAdmin[0]
assert.equal(saved.status,'Agendado')
let clientState=await a('state')
assert(!clientState.bannerAdmin&&!clientState.banners.includes('Novidade|Teste'))
const key={id:saved.id,revision:saved.revision}
await m('banner',{...campaign,...key})
await m('banner',{...key,mode:'delete'},true)
assert.equal((await a('state')).banners[0],'Novidade|Teste')
await m('banner',{id:saved.id,revision:2,mode:'toggle'})
assert(!(await a('state')).banners.includes('Novidade|Teste'))
let old=(await m('state')).bannerAdmin[1]
await m('banner',{id:old.id,revision:old.revision,mode:'up'})
assert.equal((await m('state')).bannerAdmin[0].id,old.id)
await m('banner',{id:saved.id,revision:4,mode:'delete'})
assert.equal((await m('state')).bannerAdmin.length,2)
const photo='data:image/png;base64,'+require('node:fs').readFileSync(__dirname+'/Tela.png').toString('base64')
await m('products',{rows:[{...ps[0],photo}]})
await m('products',{rows:[{...ps[0],photo:undefined}]})
assert.equal((await a('state')).products[0].photo,photo)
await m('products',{rows:[{...ps[0],photo:''}]})
assert.equal((await a('state')).products[0].photo,'')
console.log('OK: horários, permissões, edição concorrente, pausa, ordem, exclusão e fotos')
console.log('OK: cadastro, papéis, fiado, gorjeta, repetição, troca, pronto, baixa parcial, canal privado, 70 compras simultâneas, catálogo e exportação')
})()
