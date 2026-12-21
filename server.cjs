const {DatabaseSync}=require('node:sqlite'),http=require('node:http'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path')
const db=new DatabaseSync(process.env.TEST_DB||path.join(__dirname,'clube.db'))
db.exec(`CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY,data TEXT);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, ticket TEXT UNIQUE, token TEXT UNIQUE,data TEXT);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,hash TEXT,data TEXT)`)
const get=sql=>db.prepare(sql)
if(!get('SELECT * FROM state').get())get('INSERT INTO state VALUES(1,?)').run(JSON.stringify({
places:{C:'Churrasqueira',B:'Bar',P:'Piscina'},counters:{},staff:['Ana','Carlos','Fernanda'],messages:[],banners:['Pausa para um lanche|Escolha onde receber e acompanhe o preparo.','Suco de laranja com 10% de desconto|Feito na hora • 300 ml'],products:[
['LAN-001','Misto quente','Lanches',1250,0,'Pão tostado, queijo e presunto','🥪'],['BEB-001','Suco de laranja','Sucos',1000,10,'Laranja espremida na hora • 300 ml','🍊'],['POR-001','Batata frita','Porções',2800,0,'Crocante com sal • 400 g','🍟'],['LAN-002','X-salada','Lanches',2350,0,'Hambúrguer, queijo, alface e tomate','🍔'],['BEB-002','Água mineral','Bebidas',400,0,'Sem gás • 500 ml','💧'],['LAN-003','Pão de queijo','Lanches',650,0,'Porção individual','🧀']].map(([sku,name,cat,price,off,desc,icon])=>({sku,name,cat,price,off,desc,icon,active:true}))}))
const sessions=new Map(), pin=process.env.CLUBE_PIN||crypto.randomInt(100000,999999).toString(),team=process.env.EQUIPE_PIN||crypto.randomInt(100000,999999).toString()
const check=(v,m='Operação inválida')=>{if(!v)throw Error(m)},str=(x,n=90)=>{check(typeof x==='string'&&x.trim()&&x.length<=n,'Confira os campos');return x.trim()},money=x=>Number.isInteger(x)&&x>=0&&x<=1000000
const hash=(p,s)=>crypto.scryptSync(p,s,32).toString('hex')
const stages=['Confirmado','Em preparo','Pronto','Em entrega','Entregue','Cancelado']
function api(req,res,b){
const sid=req.headers.cookie?.match(/(?:^|; )sid=([a-f0-9]+)/)?.[1],ses=sessions.get(sid),role=ses?.until>Date.now()?ses.role:'',uid=role?ses?.uid:undefined,admin=role==='moderador',worker=admin||role==='equipe',a=b.action
function login(role,uid){sessions.delete(sid);let key=crypto.randomBytes(32).toString('hex');sessions.set(key,{role,uid,until:Date.now()+8*3600000});res.setHeader('Set-Cookie','sid='+key+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800');return {role}}
if(a==='logout'){sessions.delete(sid);return {}}
if(a==='staff'){check(b.pin===pin||b.pin===team,'Código inválido');return login(b.pin===pin?'moderador':'equipe')}
if(a==='register'||a==='login'){
let email=str(b.email).toLowerCase(),pass=str(b.pass,128);check(/^.+@.+\..+$/.test(email)&&pass.length>=8,'Verifique e-mail e senha de 8 caracteres ou mais')
let u=get('SELECT * FROM users WHERE email=?').get(email)
if(a==='register'){
check(!u,'E-mail já cadastrado');let salt=crypto.randomUUID(),data={name:str(b.name),nick:str(b.nick),credit:false}
return login('cliente',Number(get('INSERT INTO users(email,hash,data) VALUES(?,?,?)').run(email,salt+':'+hash(pass,salt),JSON.stringify(data)).lastInsertRowid))}
check(u&&hash(pass,u.hash.split(':')[0])===u.hash.split(':')[1],'Credenciais inválidas');return login('cliente',u.id)}
let s=JSON.parse(get('SELECT data FROM state').get().data),products=s.products,users=get('SELECT id,email,data FROM users').all().map(u=>({id:u.id,email:u.email,...JSON.parse(u.data)})),me=users.find(u=>u.id===uid)
if(a==='state'){
let orders=role?get('SELECT data FROM orders ORDER BY id DESC').all().map(x=>JSON.parse(x.data)).filter(o=>worker||o.uid===uid):[]
return {...s,...require('./banners.cjs').display(s,admin),stages,orders,role,me,counters:undefined,users:admin?users:[],products:admin?products:products.filter(p=>p.active),messages:s.messages.filter(m=>admin||role==='cliente'&&m.uid===uid)}}
check(role,'Entre na conta')
let result={}
if(a==='buy'){
check(me&&s.places[b.place]&&/^[A-Z]$/.test(b.place));check(/^[a-f0-9-]{36}$/.test(b.token))
let old=get('SELECT data FROM orders WHERE token=?').get(b.token)
if(old){let o=JSON.parse(old.data);check(o.uid===uid);return {ticket:o.ticket}}
check(b.pay==='Presencial'||b.pay==='Fiado'&&me.credit,'Pagamento indisponível')
check(money(b.tip)&&(!b.tip||s.staff.includes(b.person)))
let items=Object.entries(b.cart).map(([sku,q])=>{let p=products.find(p=>p.sku===sku&&p.active);check(p&&Number.isInteger(q)&&q>0&&q<=50,'Item indisponível ou quantidade inválida');return {sku,name:p.name,q,unit:Math.round(p.price*(100-p.off)/100)}})
let total=items.reduce((v,i)=>v+i.q*i.unit,b.tip);check(items.length&&total===b.total,'Confira preços e carrinho novamente')
let ticket=b.place+(s.counters[b.place]=(s.counters[b.place]||0)+1)
let o={ticket,uid,nick:me.nick,items,total,tip:b.tip,person:b.tip?b.person:'',pay:b.pay,paid:0,origin:b.place,place:b.place,notes:[],date:Date.now(),stage:0}
o.history=[{stage:0,time:o.date}]
get('INSERT INTO orders(ticket,token,data) VALUES(?,?,?)').run(ticket,b.token,JSON.stringify(o));result.ticket=ticket
}else if(['next','move','cancel','receive'].includes(a)){
let o=JSON.parse(get('SELECT data FROM orders WHERE ticket=?').get(b.ticket)?.data||'null');check(o&&o.stage!==5)
if(a==='move'){check(o.uid===uid&&me&&o.stage<=2&&/^[A-Z]$/.test(b.place)&&s.places[b.place]&&b.place!==o.place,'Alteração indisponível');o.notes.push(new Date().toLocaleTimeString('pt-BR')+' • '+s.places[o.place]+' → '+s.places[b.place]);o.place=b.place}
else if(a==='next'){check(worker&&o.stage===b.stage&&o.stage<4,'Atualize o pedido');o.stage++}
else if(a==='receive'){check(admin&&money(b.value)&&b.value>0&&o.paid+b.value<=o.total&&b.paid===o.paid);o.paid+=b.value}
else {check(admin&&o.stage<3&&!o.paid,'Confira a entrega e os recebimentos antes de cancelar');o.stage=5}
if(a==='next'||a==='cancel'){
o.history??=[{stage:0,time:o.date}]
o.history.push({stage:o.stage,time:Date.now()})
}
get('UPDATE orders SET data=? WHERE ticket=?').run(JSON.stringify(o),o.ticket)
}else if(a==='message'){check(me);s.messages.unshift({id:crypto.randomUUID(),uid,nick:me.nick,text:str(b.text,1000),kind:b.kind==='Sugestão'?'Sugestão':'Reclamação'})}
else{
check(admin,'Acesso restrito')
if(a==='export')return {xlsx:require('./export.cjs')(products).toString('base64')}
else if(a==='reply'){let m=s.messages.find(m=>m.id===b.id);check(m);m.reply=str(b.text,1000)}
else if(a==='credit'){let u=users.find(u=>u.id===b.id);check(u);u.credit=!!b.credit;get('UPDATE users SET data=? WHERE id=?').run(JSON.stringify(u),u.id)}
else if(a==='place'){check(/^[A-Z]$/.test(b.code)&&!s.places[b.code],'Use uma inicial livre');s.places[b.code]=str(b.name,40)}
else if(a==='banner')require('./banners.cjs').update(s,b)
else if(a==='person'){let n=str(b.name,40);check(!s.staff.includes(n));s.staff.push(n)}
else if(a==='products'){
let seen=new Set();check(Array.isArray(b.rows)&&b.rows.length)
for(let p of b.rows){check(/^[A-Z0-9-]{1,30}$/.test(p.sku)&&!seen.has(p.sku)&&money(p.price)&&p.price>0&&Number.isInteger(p.off)&&p.off>=0&&p.off<=100&&typeof p.active==='boolean','Confira SKU, preço, desconto e duplicatas');seen.add(p.sku)
let i=products.findIndex(x=>x.sku===p.sku),prev=products[i],photo=p.photo??prev?.photo??''
check(!photo||(/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(photo)&&photo.length<300000),'Imagem inválida')
products[i<0?products.length:i]={sku:p.sku,name:str(p.name),cat:str(p.cat),desc:String(p.desc||'').slice(0,250),price:p.price,off:p.off,active:p.active,icon:prev?.icon||'🍽️',photo}}}
else throw Error('Ação inválida')}
get('UPDATE state SET data=?').run(JSON.stringify(s));return result}
const server=http.createServer(async(req,res)=>{
res.setHeader('Cache-Control','no-store');res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'")
try{
if(req.method==='GET'){let f=req.url==='/'?'index.html':req.url.slice(1);check(['index.html','app.js','style.css','excel.js','logo.png'].includes(f));res.setHeader('Content-Type',f.endsWith('.svg')?'image/svg+xml':f.startsWith('logo.')?'image/'+(f.endsWith('jpg')?'jpeg':f.split('.')[1]):f.endsWith('js')?'text/javascript':f.endsWith('css')?'text/css':'text/html');return res.end(fs.readFileSync(path.join(__dirname,'public',f)))}
check(req.method==='POST'&&req.url==='/api'&&req.headers['content-type']==='application/json'&&(!req.headers.origin||req.headers.origin==='http://'+req.headers.host)&&/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host))
let raw='';req.setEncoding('utf8');for await(let part of req){raw+=part;check(raw.length<3000000)}
db.exec('BEGIN IMMEDIATE');try{let out=api(req,res,JSON.parse(raw));db.exec('COMMIT');res.end(JSON.stringify(out))}catch(e){db.exec('ROLLBACK');throw e}
}catch(e){res.statusCode=400;res.end(JSON.stringify({error:e.message}))}})
module.exports=server
if(require.main===module)server.listen(Number(process.env.PORT||3877),'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'  |  Moderador: '+pin+'  |  Equipe: '+team))
