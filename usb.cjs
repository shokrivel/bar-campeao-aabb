const fs=require('node:fs')
const path=require('node:path')
const {execFileSync,spawn}=require('node:child_process')
const port='tcp:3877'
function findAdb(){
  const options=[
    path.join(__dirname,'platform-tools','adb.exe'),
    process.env.ANDROID_HOME&&path.join(process.env.ANDROID_HOME,'platform-tools','adb.exe'),
    process.env.LOCALAPPDATA&&path.join(process.env.LOCALAPPDATA,'Android','Sdk','platform-tools','adb.exe')
  ]
  return options.find(file=>file&&fs.existsSync(file))||'adb.exe'
}
function reverse(adb){
  const attached=adb(['devices']).split(/\r?\n/).filter(line=>/^\S+\s+device\s*$/.test(line))
  if(attached.length!==1)throw Error('Conecte um único Android por cabo de dados e confira a autorização no aparelho.')
  const active=adb(['-d','reverse','--list']).split(/\r?\n/).find(row=>row.trim().split(/\s+/)[1]===port)
  if(active){
    if(active.trim().split(/\s+/)[2]!==port)throw Error('A porta 3877 no Android já aponta para outro serviço.')
    return false
  }
  adb(['-d','reverse','--no-rebind',port,port])
  return true
}
function launch(){
  const binary=findAdb()
  const adb=args=>execFileSync(binary,args,{windowsHide:true,encoding:'utf8',timeout:15000})
  try{adb(['version'])}catch{
    console.error('ADB não encontrado. Extraia o SDK Platform-Tools oficial para Windows ao lado deste iniciador, mantendo a pasta platform-tools.')
    console.error('https://developer.android.com/tools/releases/platform-tools')
    process.exitCode=1;return
  }
  const server=require('./server.cjs')
  let created=false
  function stop(){
    if(created){try{adb(['-d','reverse','--remove',port])}catch{}}
    server.closeAllConnections();server.close()
  }
  server.on('error',err=>{
    console.error(err.code==='EADDRINUSE'?'Feche a outra instância do servidor antes de conectar por USB.':err.message)
    process.exitCode=1
  })
  server.listen(3877,'127.0.0.1',()=>{
    try{created=reverse(adb)}catch(e){console.error(e.message);stop();process.exitCode=1;return}
    console.log('USB conectado. Mantenha esta janela aberta. Ctrl+C para encerrar.')
    console.log('Painel http://127.0.0.1:3877 | Moderador: '+server.moderatorCode)
    process.once('SIGINT',stop)
    spawn('explorer.exe',['http://127.0.0.1:3877'],{windowsHide:true,stdio:'ignore'}).on('error',()=>console.log('Abra o endereço do painel no navegador.')).unref()
  })
}
if(require.main===module)launch()
module.exports={reverse}
