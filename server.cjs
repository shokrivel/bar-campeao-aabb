const {DatabaseSync}=require('node:sqlite'),http=require('node:http'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path')
const db=new DatabaseSync(process.env.TEST_DB||path.join(__dirname,'clube.db'))
db.exec(`CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY,data TEXT);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, ticket TEXT UNIQUE, token TEXT UNIQUE,data TEXT);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,hash TEXT,data TEXT)`)
const get=sql=>db.prepare(sql)
if(!get('SELECT * FROM state').get())get('INSERT INTO state VALUES(1,?)').run(JSON.stringify({
places:{C:'Churrasqueira',B:'Bar',P:'Piscina'},counters:{},staff:['Ana','Carlos','Fernanda'],messages:[],banners:['Pausa para um lanche|Escolha onde receber e acompanhe o preparo.','Suco de laranja com 10% de desconto|Feito na hora • 300 ml'],products:[
['LAN-001','Misto quente','Lanches',1250,0,'Pão tostado, queijo e presunto','🥪'],['BEB-001','Suco de laranja','Sucos',1000,10,'Laranja espremida na hora • 300 ml','🍊'],['POR-001','Batata frita','Porções',2800,0,'Crocante com sal • 400 g','🍟'],['LAN-002','X-salada','Lanches',2350,0,'Hambúrguer, queijo, alface e tomate','🍔'],['BEB-002','Água mineral','Bebidas',400,0,'Sem gás • 500 ml','💧'],['LAN-003','Pão de queijo','Lanches',650,0,'Porção individual','🧀']].map(([sku,name,cat,price,off,desc,icon])=>({sku,name,cat,price,off,desc,icon,active:true}))}))
const accounts=require('./accounts.cjs')(db)
const notifications=require('./integrations.cjs').previews(db,process.env.TEST_DB?null:require('./whatsapp.cjs').config(process.env))
const check=(v,m='Operação inválida')=>{if(!v)throw Error(m)},str=(x,n=90)=>{check(typeof x==='string'&&x.trim()&&x.length<=n,'Confira os campos');return x.trim()},money=x=>Number.isInteger(x)&&x>=0&&x<=1000000
const stages=['Confirmado','Em preparo','Pronto','Em entrega','Entregue','Cancelado']
function issue(s,draft,token,paid){
 const place=draft.origin
 const ticket=place+(s.counters[place]=(s.counters[place]||0)+1)
 const o={...draft,ticket,paid,notes:[],date:Date.now(),stage:0}
 o.history=[{stage:0,time:o.date}]
 get('INSERT INTO orders(ticket,token,data) VALUES(?,?,?)').run(ticket,token,JSON.stringify(o))
 notifications.record(o,s.places)
 return ticket
}
let provider=null
try{provider=require('./payment-provider.cjs')(process.env.TEST_DB?{}:process.env)}
catch{console.error('Gateway desativado. Confira as variaveis GATEWAY no servidor.')}
const gateway=require('./gateway-controls.cjs')(db,provider)
const payments=require('./payments.cjs')(db,provider,issue,()=>{
 for(const notify of watchers)notify()
})
function api(req,res,b){
const handled=accounts.handle(req,res,b)
if(handled!==null)return handled
const session=accounts.state(req),{role,uid}=session,admin=role==='moderador',worker=admin||role==='equipe',a=b.action
let s=JSON.parse(get('SELECT data FROM state').get().data),products=s.products,users=get('SELECT id,email,data FROM users').all().map(u=>({id:u.id,email:u.email,...JSON.parse(u.data)})),me=users.find(u=>u.id===uid)
if(a==='state'){
let orders=role?get('SELECT data FROM orders ORDER BY id DESC').all().map(x=>JSON.parse(x.data)).filter(o=>worker||o.uid===uid):[]
return {...s,online:gateway.enabled(),gateway:admin?gateway.info():undefined,checkouts:payments.list(me?.id,admin),previews:admin?notifications.recent():undefined,...accounts.extras(session),...require('./banners.cjs').display(s,admin),stages,orders:worker?orders:orders.map(o=>({...o,history:o.history?.map(({stage,time})=>({stage,time}))})),role,me,counters:undefined,users:admin?users:[],products:admin?products:products.filter(p=>p.active),messages:s.messages.filter(m=>admin||role==='cliente'&&m.uid===uid)}}
check(role,'Entre na conta')
let result={}
if(a==='buy'){
check(me&&s.places[b.place]&&/^[A-Z]$/.test(b.place));check(/^[a-f0-9-]{36}$/.test(b.token))
let old=get('SELECT data FROM orders WHERE token=?').get(b.token)
if(old){let o=JSON.parse(old.data);check(o.uid===uid);return {ticket:o.ticket}}
const previous=payments.existing(uid,b.token)
if(previous)return previous
const online=gateway.enabled().includes(b.pay)
check(online||b.pay==='Presencial'||b.pay==='Fiado'&&me.credit,'Pagamento indisponível')
check(money(b.tip)&&(!b.tip||s.staff.includes(b.person)))
let items=Object.entries(b.cart).map(([sku,q])=>{let p=products.find(p=>p.sku===sku&&p.active);check(p&&Number.isInteger(q)&&q>0&&q<=50,'Item indisponível ou quantidade inválida');return {sku,name:p.name,q,unit:Math.round(p.price*(100-p.off)/100)}})
let total=items.reduce((v,i)=>v+i.q*i.unit,b.tip);check(items.length&&total===b.total,'Confira preços e carrinho novamente')
const draft={uid,nick:me.nick,items,total,tip:b.tip,person:b.tip?b.person:'',pay:b.pay,origin:b.place,place:b.place}
if(online)return payments.reserve(draft,b.token)
result.ticket=issue(s,draft,b.token,0)
}else if(['next','move','cancel','receive'].includes(a)){
let o=JSON.parse(get('SELECT data FROM orders WHERE ticket=?').get(b.ticket)?.data||'null');check(o&&o.stage!==5)
if(a==='move'){check(o.uid===uid&&me&&o.stage<=2&&/^[A-Z]$/.test(b.place)&&s.places[b.place]&&b.place!==o.place,'Alteração indisponível');o.notes.push(new Date().toLocaleTimeString('pt-BR')+' • '+s.places[o.place]+' → '+s.places[b.place]);o.place=b.place}
else if(a==='next'){check(worker&&o.stage===b.stage&&o.stage<4,'Atualize o pedido');o.stage++}
else if(a==='receive'){check(admin&&money(b.value)&&b.value>0&&o.paid+b.value<=o.total&&b.paid===o.paid);o.paid+=b.value}
else {check(admin&&o.stage<3&&!o.paid,'Confira a entrega e os recebimentos antes de cancelar');o.stage=5}
if(a==='next')notifications.record(o,s.places)
if(a==='next'||a==='cancel'){
o.history??=[{stage:0,time:o.date}]
o.history.push({stage:o.stage,time:Date.now(),operatorId:session.employee||null})
}
get('UPDATE orders SET data=? WHERE ticket=?').run(JSON.stringify(o),o.ticket)
}else if(a==='message'){check(me);s.messages.unshift({id:crypto.randomUUID(),uid,nick:me.nick,text:str(b.text,1000),kind:b.kind==='Sugestão'?'Sugestão':'Reclamação'})}
else{
check(admin,'Acesso restrito')
if(a==='gatewaySave')return gateway.update(b)
if(a==='gatewayProbe')return {}
if(a==='export')return {xlsx:require('./export.cjs')(products).toString('base64')}
else if(a==='reply'){let m=s.messages.find(m=>m.id===b.id);check(m);m.reply=str(b.text,1000)}
else if(a==='credit'){let u=users.find(u=>u.id===b.id);check(u);u.credit=!!b.credit;get('UPDATE users SET data=? WHERE id=?').run(JSON.stringify(u),u.id)}
else if(a==='place'){check(/^[A-Z]$/.test(b.code)&&!s.places[b.code],'Use uma inicial livre');s.places[b.code]=str(b.name,40)}
else if(a==='banner')require('./banners.cjs').update(s,b)
else if(a==='person'){let n=str(b.name,40);check(!s.staff.includes(n));s.staff.push(n)}
else if(a==='products'){
let seen=new Set();check(Array.isArray(b.rows)&&b.rows.length&&b.rows.length<=500)
for(let p of b.rows){check(typeof p.sku==='string'&&String(p.desc??'').length<=250&&/^[A-Z0-9-]{1,30}$/.test(p.sku)&&!seen.has(p.sku)&&money(p.price)&&p.price>0&&Number.isInteger(p.off)&&p.off>=0&&p.off<=100&&typeof p.active==='boolean','Confira SKU, preço, desconto e duplicatas');seen.add(p.sku)
let i=products.findIndex(x=>x.sku===p.sku),prev=products[i],photo=p.photo??prev?.photo??''
check(!photo||(/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(photo)&&photo.length<300000),'Imagem inválida')
products[i<0?products.length:i]={sku:p.sku,name:str(p.name),cat:str(p.cat),desc:String(p.desc||'').slice(0,250),price:p.price,off:p.off,active:p.active,icon:prev?.icon||'🍽️',photo}}}
else throw Error('Ação inválida')}
get('UPDATE state SET data=?').run(JSON.stringify(s));return result}
// An invalidation contains no order details. Clients re-fetch authorized state.
const watchers=new Set()
function staffSession(req){
  const session=accounts.state(req)
  return session.until>Date.now()&&['moderador','equipe'].includes(session.role)
}
function kitchenStream(req,res){
  if(!staffSession(req)){res.writeHead(403);res.end();return}
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store'})
  res.write(': connected\n\n')
  const notify=()=>{
    if(!staffSession(req))return res.end()
    res.write('data: refresh\n\n')
  }
  watchers.add(notify)
  const heartbeat=setInterval(()=>{
    if(!staffSession(req))res.end()
    else res.write(': keepalive\n\n')
  },20000)
  res.on('close',()=>{clearInterval(heartbeat);watchers.delete(notify)})
}
const server=http.createServer(async(req,res)=>{
res.setHeader('Cache-Control','no-store');res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'")
try{
if(req.method==='GET'&&req.url==='/kitchen-events'){
  check(/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host)&&(!req.headers.origin||req.headers.origin==='http://'+req.headers.host))
  return kitchenStream(req,res)
}
if(req.method==='GET'){let f=req.url==='/'?'index.html':req.url.slice(1);check(['index.html','app.js','style.css','excel.js','logo.png'].includes(f));res.setHeader('Content-Type',f.endsWith('.svg')?'image/svg+xml':f.startsWith('logo.')?'image/'+(f.endsWith('jpg')?'jpeg':f.split('.')[1]):f.endsWith('js')?'text/javascript':f.endsWith('css')?'text/css':'text/html');return res.end(fs.readFileSync(path.join(__dirname,'public',f)))}
check(req.method==='POST'&&req.url==='/api'&&/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type']||'')&&(req.localClientOnly===true||((!req.headers.origin||req.headers.origin==='http://'+req.headers.host)&&/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host))))
let raw='';req.setEncoding('utf8');for await(let part of req){raw+=part;check(raw.length<3000000)}
const body=JSON.parse(raw)
if(req.localClientOnly){check(require('./lan.cjs').apiActions.has(body.action));check(!['moderador','equipe'].includes(accounts.state(req).role))}
if(body.action==='gatewayProbe'){
 check(accounts.state(req).role==='moderador'&&!req.localClientOnly,'Acesso restrito')
 await gateway.probe()
}
let result
db.exec('BEGIN IMMEDIATE')
try{result=api(req,res,body);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
res.end(JSON.stringify(result))
if(['buy','move','next','receive','cancel','employeeToggle','logout'].includes(body.action)){
  for(const notify of watchers)notify()
}
}catch(e){res.statusCode=400;res.end(JSON.stringify({error:e.message}))}})
server.on('listening',()=>{const stop=notifications.queue.start();if(stop)server.once('close',stop)})
server.on('listening',()=>{const stop=payments.start();if(stop)server.once('close',stop)})
server.moderatorCode=accounts.moderator
module.exports=server
if(require.main===module)server.listen(Number(process.env.PORT||3877),'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'  |  Moderador: '+accounts.moderator))
