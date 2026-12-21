const {DatabaseSync,backup}=require('node:sqlite')
const fs=require('node:fs'),path=require('node:path')
function verify(db){
 if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Banco inconsistente')
 for(const table of ['orders','users','state','profiles','employees'])db.prepare('SELECT * FROM '+table+' LIMIT 0').all()
 const state=JSON.parse(db.prepare('SELECT data FROM state WHERE id=1').get().data)
 if(!Array.isArray(state.products)||!state.counters)throw Error('Estado invalido')
}
async function snapshot(source,target){
 const db=new DatabaseSync(source,{readOnly:true})
 try{
  verify(db)
  fs.mkdirSync(path.dirname(target),{recursive:true,mode:0o700})
  fs.closeSync(fs.openSync(target,'wx',0o600))
  try{
   await backup(db,target)
   const check=new DatabaseSync(target,{readOnly:true})
   try{verify(check)}finally{check.close()}
  }catch(e){fs.unlinkSync(target);throw e}
 }finally{db.close()}
 return target
}
module.exports=snapshot
if(require.main===module){
 const [action,file]=process.argv.slice(2)
 const live=path.join(__dirname,'clube.db')
 const dir=path.join(__dirname,'.private','backups')
 if(action==='backup')snapshot(live,path.join(dir,'clube-'+Date.now()+'.db')).then(console.log)
 else if(action==='restaurar'&&file)snapshot(file,path.join(dir,'restaurado-'+Date.now()+'.db')).then(console.log)
 else throw Error('Use backup ou restaurar <arquivo.db>')
}
