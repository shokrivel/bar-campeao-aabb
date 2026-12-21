const { randomUUID } = require('node:crypto')
function list(state) {
  return state.banners.map((entry,index)=>{
    if(typeof entry!=='string')return entry
    const [title,...parts]=entry.split('|')
    return {id:'legacy-'+index,title,subtitle:parts.join(' '),enabled:true,start:null,end:null,revision:0}
  })
}
function status(item, now) {
  if(!item.enabled)return 'Pausado'
  if(item.end!==null&&item.end<=now)return 'Encerrado'
  if(item.start!==null&&item.start>now)return 'Agendado'
  return 'Publicado'
}
function display(state,admin,now=Date.now()){
  const entries=list(state).map(item=>({...item,status:status(item,now)}))
  const banners=entries.filter(item=>item.status==='Publicado').slice(0,5).map(item=>item.title+'|'+item.subtitle)
  if(!banners.length)banners.push('Bar Campeão|Escolha seus itens e o local de entrega.')
  return {banners,bannerAdmin:admin?entries:undefined}
}
function update(state,b){
  const entries=list(state)
  const i=entries.findIndex(item=>item.id===b.id)
  if(b.id&&(i<0||entries[i].revision!==b.revision))throw Error('Banner alterado em outra sessão. Atualize a página.')
  if(b.mode==='save'){
    const validDate=t=>t===null||Number.isSafeInteger(t)&&t>=0&&t<253402300800000
    if(!validDate(b.start)||!validDate(b.end)||b.end!==null&&b.start!==null&&b.end<=b.start)throw Error('O fim deve ser posterior ao início.')
    const clean=t=>{
      if(typeof t!=='string'||!t.trim()||t.length>90||t.includes('|'))throw Error('Use textos de até 90 caracteres sem barra vertical.')
      return t.trim()
    }
    const item={id:b.id||randomUUID(),revision:(entries[i]?.revision||0)+1,title:clean(b.title),subtitle:clean(b.subtitle),start:b.start,end:b.end,enabled:b.enabled===true}
    if(i>=0)entries[i]=item
    else if(entries.length<30)entries.unshift(item)
    else throw Error('Remova um banner antigo antes de criar outro.')
  }else if(i<0)throw Error('Selecione um banner.')
  else if(b.mode==='delete')entries.splice(i,1)
  else if(b.mode==='toggle'){entries[i].enabled=!entries[i].enabled;entries[i].revision++}
  else if(b.mode==='up'&&i>0){entries[i].revision++;entries[i-1].revision++;entries.splice(i-1,0,...entries.splice(i,1))}
  else throw Error('Ação indisponível.')
  state.banners=entries
}
module.exports={display,update}
