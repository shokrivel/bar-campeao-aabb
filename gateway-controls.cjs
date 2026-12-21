function controls(db,provider){
 db.exec("CREATE TABLE IF NOT EXISTS gateway_config(id INTEGER PRIMARY KEY,scope TEXT,methods TEXT,revision INTEGER); INSERT OR IGNORE INTO gateway_config VALUES(1,'','[]',0)")
 const get=()=>db.prepare('SELECT * FROM gateway_config WHERE id=1').get()
 let checked=[],validUntil=0
 function enabled(){
  const row=get()
  return provider?.mode==='live'&&row.scope===provider.scope?JSON.parse(row.methods):[]
 }
 function blocked(){
  return !!db.prepare("SELECT 1 FROM checkout WHERE scope<>? AND status IN ('queued','creating','pending','review') LIMIT 1").get(provider?.scope||'')
 }
 function info(){
  return {mode:provider?.mode||'off',origin:provider?.origin,methods:enabled(),revision:get().revision,
   verified:Date.now()<validUntil?checked:[],blocked:blocked()}
 }
 async function probe(){
  checked=[];validUntil=0
  if(!provider)throw Error('Gateway ausente')
  try{checked=await provider.check();validUntil=Date.now()+300000}
  catch{throw Error('Falha na consulta. Confira a conta e as credenciais no servidor.')}
 }
 function update(b){
  const row=get()
  if(row.revision!==b.revision)throw Error('Atualize o painel antes de salvar')
  if(!Array.isArray(b.methods))throw Error('Selecao invalida')
  const methods=[...new Set(b.methods)]
  if(methods.length&&(provider?.mode!=='live'||blocked()||Date.now()>=validUntil||!methods.every(m=>checked.includes(m))))
   throw Error('Verifique o gateway e os pagamentos pendentes')
  db.prepare('UPDATE gateway_config SET scope=?,methods=?,revision=revision+1 WHERE id=1').run(provider?.scope||'',JSON.stringify(methods))
  for(const m of ['Pix','Cartao'])if(!methods.includes(m))
   db.prepare("UPDATE checkout SET status='expired' WHERE status='queued' AND json_extract(draft,'$.pay')=? AND scope=?").run(m,provider?.scope||'')
  return {}
 }
 return {enabled,info,probe,update}
}
module.exports=controls
