const crypto = require('node:crypto')
const requireValue = (ok, msg='Confira os dados informados') => { if (!ok) throw Error(msg) }
function text(value, max=90) {
  requireValue(typeof value==='string' && value.trim() && value.length<=max)
  return value.trim()
}
function emailOf(value){
  const email=text(value).toLowerCase()
  requireValue(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Confira o e-mail')
  return email
}
function cpfEnd(value){
  const raw=text(value,14)
  const cpf=raw.replace(/[.-]/g,'')
  const valid=/^(\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/.test(raw)&&! /^(\d)\1{10}$/.test(cpf)
  requireValue(valid,'CPF inválido')
  for(let n=9;n<=10;n++){
    let sum=0
    for(let i=0;i<n;i++)sum+=Number(cpf[i])*(n+1-i)
    requireValue((sum*10%11)%10===Number(cpf[n]),'CPF inválido')
  }
  return cpf.slice(-2)
}
function profile(data,old={}){
  const name=text(data.name)
  requireValue(name.split(/\s+/).length>=2,'Informe o nome completo')
  const phone=text(data.phone,24).replace(/[ ()-]/g,'').replace(/^\+?55(?=\d{11}$)/,'')
  requireValue(/^[1-9]{2}9\d{8}$/.test(phone),'Informe o celular com DDD')
  const end=old.end||cpfEnd(data.cpf)
  const consent=data.consent===true
  return {name,nick:text(data.nick,40),phone,end,consent,
    changedAt:old.phone===phone&&old.consent===consent?old.changedAt:Date.now()}
}
function password(p){
  const pass=text(p,128)
  requireValue(pass.length>=8,'Use pelo menos 8 caracteres na senha')
  const salt=crypto.randomUUID()
  return salt+':'+crypto.scryptSync(pass,salt,32).toString('hex')
}
function matches(p,stored){
  const [salt,digest]=stored.split(':')
  return crypto.timingSafeEqual(crypto.scryptSync(text(p,128),salt,32),Buffer.from(digest,'hex'))
}
function issue(){return crypto.randomBytes(16).toString('hex')}
const digest=code=>crypto.createHash('sha256').update(code).digest('hex')
module.exports=function accounts(db){
  db.exec(`CREATE TABLE IF NOT EXISTS moderator_account(id INTEGER PRIMARY KEY CHECK(id=1),username TEXT UNIQUE NOT NULL,hash TEXT);
  CREATE TABLE IF NOT EXISTS profiles(uid INTEGER PRIMARY KEY, details TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS employees(id INTEGER PRIMARY KEY,email TEXT UNIQUE,name TEXT,hash TEXT,active INTEGER);
  CREATE TABLE IF NOT EXISTS recovery(uid INTEGER PRIMARY KEY, digest TEXT, expires INTEGER)`)
  const sql=q=>db.prepare(q),sessions=new Map(),failures=new Map()
  const account=()=>sql('SELECT username,hash FROM moderator_account WHERE id=1').get()
  const activation=crypto.randomBytes(8).toString('hex')
  const moderator=account()?.hash?'login individual':account()?activation:process.env.CLUBE_PIN||activation
  function provision(username){
    requireValue(/^[a-z][a-z0-9._-]{2,39}$/.test(username),'Login inválido')
    requireValue(!account(),'A conta já existe')
    sql('INSERT INTO moderator_account(id,username) VALUES(1,?)').run(username)
    for(const [key,s] of sessions)if(s.role==='moderador')sessions.delete(key)
  }
  const getProfile=uid=>JSON.parse(sql('SELECT details FROM profiles WHERE uid=?').get(uid)?.details||'{}')
  function revoke(uid,employee){
    for(const [key,s] of sessions)if(uid&&s.uid===uid||employee&&s.employee===employee)sessions.delete(key)
  }
  function handle(req,res,b){
    const sid=req.headers.cookie?.match(/(?:^|; )sid=([a-f0-9]+)/)?.[1],now=Date.now()
    for(const [key,s] of sessions)if(s.until<=now)sessions.delete(key)
    for(const [key,f] of failures)if(f.until<=now)failures.delete(key)
    const session=sessions.get(sid)||{}, {role='',uid,employee}=session,a=b.action
    function cookie(value,seconds){
      res.setHeader('Set-Cookie','sid='+value+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+seconds+(req.localClientOnly?'; Secure':''))
    }
    function login(role,uid,employee){
      sessions.delete(sid)
      const key=crypto.randomBytes(32).toString('hex')
      sessions.set(key,{role,uid,employee,until:now+8*3600000})
      cookie(key,28800)
      return {role}
    }
    function authenticate(key,verify){
      const failure=failures.get(key)||{count:0,until:now+60000}
      requireValue(failure.count<6,'Aguarde um minuto e tente novamente')
      if(!verify()){
        failure.count++;failures.set(key,failure)
        throw Error('Credenciais inválidas ou código expirado')
      }
      failures.delete(key)
    }
    function end(){sessions.delete(sid);cookie('',0);return {}}
    if(a==='logout')return end()
    if(['moderatorLogin','moderatorActivate','moderatorPassword'].includes(a)){
      requireValue(!req.localClientOnly,'Acesso restrito')
      const row=account()
      requireValue(row,'Conta indisponível')
      const change=a==='moderatorPassword'
      if(change)requireValue(role==='moderador','Acesso restrito')
      authenticate('moderador',()=>{
        if(!change&&String(b.username||'').trim().toLowerCase()!==row.username)return false
        if(a==='moderatorActivate')return !row.hash&&b.pin===activation
        return !!row.hash&&matches(change?b.current:b.pass,row.hash)
      })
      if(a==='moderatorLogin')return login('moderador')
      const pass=text(b.pass,128)
      requireValue(pass.length>=12&&pass===b.confirm&&pass!==activation&&pass!==b.current,'Confira a confirmação e use ao menos 12 caracteres diferentes da senha anterior')
      requireValue(sql('UPDATE moderator_account SET hash=? WHERE id=1 AND hash IS ?').run(password(pass),row.hash).changes===1)
      for(const [key,s] of sessions)if(s.role==='moderador')sessions.delete(key)
      return change?end():login('moderador')
    }
    if(a==='staff'){
      requireValue(!account()&&!req.localClientOnly,'Use a conta de moderação')
      authenticate('moderador',()=>b.pin===moderator)
      return login('moderador')
    }
    if(a==='employeeCreate'||a==='employeeToggle'){
      requireValue(role==='moderador','Acesso restrito')
      if(a==='employeeCreate'){
        const email=emailOf(b.email)
        requireValue(!sql('SELECT id FROM employees WHERE email=?').get(email),'Conta de equipe já existente')
        sql('INSERT INTO employees(email,name,hash,active) VALUES(?,?,?,1)').run(email,text(b.name),password(b.pass))
      }else{
        requireValue(Number.isInteger(b.id)&&typeof b.enabled==='boolean')
        requireValue(sql('UPDATE employees SET active=? WHERE id=?').run(+b.enabled,b.id).changes===1)
        revoke(null,b.id)
      }
      return {}
    }
    if(a==='employeeLogin'){
      const email=emailOf(b.email),e=sql('SELECT * FROM employees WHERE email=?').get(email)
      authenticate('staff:'+email,()=>e?.active&&matches(b.pass,e.hash))
      return login('equipe',undefined,e.id)
    }
    if(['login','register','recover'].includes(a)){
      const email=emailOf(b.email),u=sql('SELECT * FROM users WHERE email=?').get(email)
      if(a==='register'){
        requireValue(!u,'E-mail já cadastrado')
        const p=profile(b)
        const id=Number(sql('INSERT INTO users(email,hash,data) VALUES(?,?,?)').run(email,password(b.pass),JSON.stringify({name:p.name,nick:p.nick,credit:false})).lastInsertRowid)
        sql('INSERT INTO profiles VALUES(?,?)').run(id,JSON.stringify(p))
        return login('cliente',id)
      }
      if(a==='recover'){
        const code=u&&sql('SELECT * FROM recovery WHERE uid=?').get(u.id)
        authenticate('reset:'+email,()=>code&&code.expires>now&&digest(text(b.code,64))===code.digest)
        sql('UPDATE users SET hash=? WHERE id=?').run(password(b.pass),u.id)
        sql('DELETE FROM recovery WHERE uid=?').run(u.id)
        revoke(u.id)
        return end()
      }
      authenticate('client:'+email,()=>u&&matches(b.pass,u.hash))
      return login('cliente',u.id)
    }
    if(['profile','newCode','logoutAll','changePassword'].includes(a)){
      requireValue(role==='cliente','Entre como cliente')
      const u=sql('SELECT * FROM users WHERE id=?').get(uid)
      if(a==='logoutAll'){revoke(uid);return end()}
      authenticate('verify:'+uid,()=>matches(b.current,u.hash))
      if(a==='newCode'){
        const code=issue()
        sql('INSERT OR REPLACE INTO recovery VALUES(?,?,?)').run(uid,digest(code),now+30*86400000)
        return {code}
      }
      if(a==='changePassword'){
        sql('UPDATE users SET hash=? WHERE id=?').run(password(b.pass),uid)
        sql('DELETE FROM recovery WHERE uid=?').run(uid)
        revoke(uid);return end()
      }
      const email=emailOf(b.email),p=profile(b,getProfile(uid))
      requireValue(!sql('SELECT id FROM users WHERE email=? AND id<>?').get(email,uid),'E-mail já cadastrado')
      sql('INSERT OR REPLACE INTO profiles VALUES(?,?)').run(uid,JSON.stringify(p))
      sql('UPDATE users SET email=?,data=? WHERE id=?').run(email,JSON.stringify({name:p.name,nick:p.nick,credit:!!JSON.parse(u.data).credit}),uid)
      if(email!==u.email){sql('DELETE FROM recovery WHERE uid=?').run(uid);revoke(uid);return login('cliente',uid)}
      return {}
    }
    return null
  }
  function state(req){
    const sid=req.headers.cookie?.match(/(?:^|; )sid=([a-f0-9]+)/)?.[1]
    const {role='',uid,employee,until}=sessions.get(sid)||{}
    return {role,uid,employee,until}
  }
  function extras(session){
    const {uid,role,employee,until}=session
    const mod=account()
    return {moderatorMode:mod?(mod.hash?'login':'activate'):'terminal',moderatorName:role==='moderador'?mod?.username:undefined,expires:until,profile:uid?getProfile(uid):undefined,
      sessionCount:uid?[...sessions.values()].filter(s=>s.uid===uid).length:undefined,
      employees:role==='moderador'?sql('SELECT id,email,name,active FROM employees ORDER BY name').all():undefined,
      operator:employee?sql('SELECT name FROM employees WHERE id=?').get(employee)?.name:undefined}
  }
  return {handle,state,extras,moderator,provision}
}
