const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto')
const endpoint=require('./mobile/endpoint')
const {spawn}=require('node:child_process')
const panels=require('./server.cjs')
const read=name=>fs.readFileSync(path.join(__dirname,'.private',name))
const addresses=Object.values(os.networkInterfaces()).flat().filter(a=>{
  try{return a.family==='IPv4'&&!a.internal&&endpoint(a.address)}catch{return false}
}).map(a=>a.address)
const cert=read('test.pem'),key=read('test.key'),leaf=new crypto.X509Certificate(cert)
const address=addresses.find(a=>leaf.checkIP(a))
if(!address||Date.parse(leaf.validTo)<Date.now()+60000)throw Error('Reemita o certificado local para o IP atual do PC.')
const code=crypto.randomInt(10000000,100000000).toString()
const remote=require('./lan.cjs').create({key,cert,host:address+':8443',code,handler:panels.listeners('request')[0]})
function stop(){
 for(const srv of [remote,panels]){srv.closeAllConnections();srv.close()}
}
for(const srv of [remote,panels])srv.on('error',e=>{console.error(e.message);stop();process.exitCode=1})
panels.listen(3877,'127.0.0.1',()=>remote.listen(8443,address,()=>{
 console.log('Painel local http://127.0.0.1:3877  |  Moderador: '+panels.moderatorCode)
 console.log('Bar Campeão Teste  |  Wi-Fi: '+address+'  |  Código: '+code)
 console.log('Use somente na rede privada de testes. Ctrl+C encerra os dois servidores.')
 if(process.platform==='win32')spawn('explorer.exe',['http://127.0.0.1:3877'],{windowsHide:true,stdio:'ignore'}).on('error',()=>{}).unref()
}))
process.once('SIGINT',stop)
