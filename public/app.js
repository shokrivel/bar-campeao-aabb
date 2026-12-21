const $=x=>document.querySelector(x),esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),br=x=>(x/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),unit=p=>Math.round(p.price*(100-p.off)/100)
let s={},page='Cardápio',cart={},cat='Todos',slide=0,paused=false,token=crypto.randomUUID(),edit='',timer,busy=false,previous={},preview=null
function toast(t){let el=$('output');el.hidden=false;el.textContent=t;clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,4400)}
async function call(action,data={}){let r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,action})}),v=await r.json();if(!r.ok)throw Error(v.error);return v}
const btn=(label,act,key='',cl='')=>`<button type="button" class="${cl}" data-do="${act}" data-key="${esc(key)}">${esc(label)}</button>`
const field=(l,k,v='',type='text',attr='required')=>`<label>${l}<input name="${k}" type="${type}" value="${esc(v)}" ${attr}></label>`
const select=(l,k,opts,v)=>`<label>${l}<select name="${k}">${Object.entries(opts).map(([id,t])=>`<option value="${esc(id)}" ${v===id?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`
const form=(a,html,label,key='')=>`<form data-act="${a}" data-key="${esc(key)}">${html}<button class="primary">${label}</button></form>`
const go=(p)=>{page=p;render();scrollTo(0,0)}
function banner(){let [title,sub]=s.banners[slide%s.banners.length].split('|');return `<b>BAR CAMPEÃO   / ${slide%s.banners.length+1} / ${s.banners.length}</b><h1>${esc(title)}</h1><p>${esc(sub)}</p>${btn(paused?'Retomar':'Pausar','pause')} ${btn('Próximo →','slide')}`}
function qty(p){return cart[p.sku]?`<div>${btn('−','sub',p.sku)} <b>${cart[p.sku]}</b> ${btn('+','add',p.sku,'primary')}</div>`:btn('Adicionar +','add',p.sku,'primary')}
const chosen=()=>s.products.filter(p=>cart[p.sku]),sum=()=>chosen().reduce((a,p)=>a+unit(p)*cart[p.sku],0)
function menu(){return `<section>${banner()}</section><h2>Cardápio</h2><div class="chips">${[...new Set(['Todos',...s.products.map(p=>p.cat)])].map(t=>btn(t,'cat',t,t===cat?'on':'')).join('')}</div><div class="grid">${s.products.filter(p=>cat==='Todos'||p.cat===cat).map(p=>`<article>${p.photo?'<div class="pic">'+'<img alt="" src="'+p.photo+'">'+'</div>':' '}<div>${p.off?'<span class="tag">−'+p.off+'%</span>':''}<h3>${esc(p.name)}</h3><small>${esc(p.desc)}</small></div><div class="row"><div>${p.off?'<del>'+br(p.price)+'</del><br>':''}<b>${br(unit(p))}</b></div>${qty(p)}</div></article>`).join('')}</div>`}
function checkout(){if(!chosen().length)return '<p>Seu carrinho está vazio.</p>'+btn('Ver cardápio','go','Cardápio')
return chosen().map(p=>`<article class="row"><b>${esc(p.name)} • ${br(unit(p)*cart[p.sku])}</b>${qty(p)}</article>`).join('')+(s.me?form('buy',select('Onde quer receber?','place',s.places)+select('Pagamento','pay',s.me.credit?{Presencial:'Presencial',Fiado:'Fiado'}:{Presencial:'Presencial'})+'<details><summary>Adicionar gorjeta</summary>'+select('Atendente','person',Object.fromEntries(s.staff.map(n=>[n,n])))+field('Valor da gorjeta (R$)','tip',0,'number','min="0" step="0.01"')+'</details><strong id="total">Total '+br(sum())+'</strong>','Confirmar pedido'):btn('Entrar para finalizar','account','','primary'))}
function progress(o){
 const events=o.history||[{stage:0,time:o.date}]
 const time=t=>new Date(t).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})
 return '<ol class="progress" aria-label="Andamento">'+s.stages.map((name,i)=>{
 let event=events.find(e=>e.stage===i)
 if(i===5&&o.stage!==5||o.stage===5&&!event)return ''
 return '<li class="'+(i===o.stage?'current':i<o.stage?'done':'')+'">'+name+'<small>'+(event?time(event.time):'')+'</small></li>'
 }).join('')+'</ol>'
}
function orders(admin,worker){return [...s.orders].sort((a,b)=>Number(a.stage>=4)-Number(b.stage>=4)).map(o=>`<article><div class="row"><strong class="big">${o.ticket} · ${esc(s.places[o.place])}</strong><b class="tag">${s.stages[o.stage]}</b></div><small>${esc(o.nick)} • ${new Date(o.date).toLocaleString('pt-BR')}</small>${progress(o)}${o.notes.map(n=>'<p class="warn">'+esc(n)+'</p>').join('')}${o.items.map(i=>'<p>'+i.q+' × '+esc(i.name)+' • '+br(i.unit*i.q)+'</p>').join('')}${o.tip?'<p>Gorjeta para '+esc(o.person)+' • '+br(o.tip)+'</p>':''}<b>${br(o.total)} · ${o.pay}</b><small>${o.stage===5?'Cancelado':'Em aberto '+br(o.total-o.paid)}</small>
${!worker&&o.stage<3?form('move',select('Novo local','place',s.places,o.place),'Alterar destino',o.ticket):''}
${worker&&o.stage<4?btn('Avançar → '+s.stages[o.stage+1],'next',o.ticket,'primary'):''}
${admin&&o.stage<3&&!o.paid?btn('Cancelar','cancel',o.ticket):''}
${admin&&o.stage!==5&&o.paid<o.total?form('receive',field('Recebimento (R$)','value',(o.total-o.paid)/100,'number','step=".01" min=".01" required'),'Registrar recebimento',o.ticket):''}</article>`).join('')||'<p>Ainda não há pedidos.</p>'}
function adminPage(){let p=s.products.find(x=>x.sku===edit)||{}
return '<h2>Catálogo</h2>'+btn('Exportar XLSX','export')+'<article><label>Importar produtos XLSX<input id="file" type="file" accept=".xlsx"></label><div id="preview"></div></article>'+form('product',field('SKU','sku',p.sku,'text',edit?'readonly':'required')+field('Produto','name',p.name)+field('Categoria','cat',p.cat)+field('Descrição','desc',p.desc,'text','')+field('Preço (R$)','price',p.price/100||'','number','required step=".01" min=".01"')+field('Desconto (%)','off',p.off||0,'number','min="0" max="100" required')+select('Visibilidade','active',{sim:'Ativo',nao:'Oculto'},p.active===false?'nao':'sim')+'<label>Foto · até 8 MB<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label><div id="picture">'+(p.photo?'<img width="210" alt="Foto atual" src="'+p.photo+'">':'')+'</div>'+(p.photo?select('Foto atual','remove',{keep:'Manter se não enviar outra',remove:'Remover ao salvar'}):'')+'',edit?'Salvar alterações':'Criar produto')+btn('Limpar','edit')+s.products.map(p=>'<article class="row">'+esc(p.name)+' • '+br(unit(p))+(p.active?'':' (oculto)')+btn('Editar','edit',p.sku)+'</article>').join('')}
let editingBanner=''
function localDate(time){
 if(time==null)return ''
 const d=new Date(time)
 return new Date(time-d.getTimezoneOffset()*60000).toISOString().slice(0,16)
}
function campaigns(){
 const item=s.bannerAdmin.find(b=>b.id===editingBanner)||{}
 const period=b=>[b.start,b.end].map(t=>t===null?'Sem limite':new Date(t).toLocaleString('pt-BR')).join(' → ')
 return '<h2 id="campaign">Novidades</h2><small>Exibimos os cinco primeiros banners publicados. Os horários seguem o relógio deste dispositivo.</small>'+
 form('banner',field('Título','title',item.title,'text','required maxlength="90"')+
 field('Descrição','subtitle',item.subtitle,'text','required maxlength="90"')+
 field('Início opcional','start',localDate(item.start),'datetime-local','')+
 field('Fim opcional','end',localDate(item.end),'datetime-local','')+
 select('Exibição','enabled',{yes:'Conforme período',no:'Pausado'},item.enabled===false?'no':'yes'),item.id?'Salvar alterações':'Criar banner',item.id||'')+
 (item.id?btn('Cancelar edição','campaign'):'')+
 s.bannerAdmin.map((b,i)=>'<article><b>'+esc(b.title)+'</b> <span class="tag">'+b.status+'</span><p>'+esc(b.subtitle)+'</p><small>'+period(b)+'</small><br>'+
 btn('Editar','campaign',b.id)+' '+btn(b.enabled?'Pausar':'Ativar','toggle',b.id)+' '+(i?btn('Subir','up',b.id):'')+' '+btn('Excluir','delete',b.id)+'</article>').join('')
}
async function photo(file){
 if(file.size>8000000||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Escolha PNG, JPEG ou WebP de até 8 MB.')
 const img=await createImageBitmap(file)
 try{
  const c=document.createElement('canvas'),ctx=c.getContext('2d')
  c.width=480;c.height=320
  ctx.fillStyle='#faf9f5';ctx.fillRect(0,0,480,320)
  const scale=Math.min(480/img.width,320/img.height),w=img.width*scale,h=img.height*scale
  ctx.drawImage(img,(480-w)/2,(320-h)/2,w,h)
  return c.toDataURL('image/jpeg',.82)
 }finally{img.close()}
}
function manage(){let valid=s.orders.filter(o=>o.stage!==5)
return '<h2>Caixa acumulado</h2><article>Recebido '+br(valid.reduce((v,o)=>v+o.paid,0))+' • Pendente '+br(valid.reduce((v,o)=>v+o.total-o.paid,0))+'<p>Gorjetas registradas</p>'+s.staff.map(n=>esc(n)+' • '+br(valid.filter(o=>o.person===n).reduce((v,o)=>v+o.tip,0))).join('<br>')+'</article><h2>Clientes e fiado</h2>'+s.users.map(u=>'<article class="row"><div>'+esc(u.nick)+' • '+esc(u.email)+'<small>Fiado em aberto '+br(valid.filter(o=>o.uid===u.id&&o.pay==='Fiado').reduce((v,o)=>v+o.total-o.paid,0))+'</small></div>'+btn(u.credit?'Revogar fiado':'Liberar fiado','credit',u.id)+'</article>').join('')+form('place',field('Inicial livre','code')+field('Local de entrega','name'),'Adicionar local')+form('person',field('Nome do atendente','name'),'Adicionar atendente')+campaigns()}
function account(){let login=field('E-mail','email','','email')+field('Senha • mínimo 8 caracteres','pass','','password')
return '<p class="warn">Demonstração local. Use apenas dados fictícios.</p>'+form('login',login,'Entrar')+form('register',field('Nome completo','name')+field('Apelido no clube','nick')+login,'Criar conta de teste')+form('staff',field('Código exibido no terminal','pin','','password'),'Acessar equipe ou moderação')}
function render(){
let admin=s.role==='moderador',worker=admin||s.role==='equipe',pages=admin?['Pedidos','Catálogo','Gestão','Canal']:worker?['Pedidos']:['Cardápio','Carrinho','Pedidos','Canal']
if(worker&&!pages.includes(page))page='Pedidos'
$('#account').textContent=s.role?(s.me?.nick||s.role)+' · Sair':'Entrar'
$('#nav').innerHTML=pages.map(p=>btn(p+(p==='Carrinho'&&chosen().length?' ('+Object.values(cart).reduce((a,b)=>a+b,0)+')':''),'go',p,page===p?'on':'')).join('')
document.body.classList.toggle('basket',page==='Cardápio'&&!!chosen().length);let html=page==='Cardápio'?menu():page==='Carrinho'?checkout():!s.role?account():page==='Pedidos'?orders(admin,worker):page==='Catálogo'&&admin?adminPage():page==='Gestão'&&admin?manage():(admin?'':form('message',select('Tipo','kind',{Sugestão:'Sugestão',Reclamação:'Reclamação'})+'<textarea name="text" placeholder="Escreva para a moderação" required></textarea>','Enviar em privado'))+s.messages.map(m=>'<article><b>'+esc(m.kind)+' · '+esc(m.nick)+'</b><p>'+esc(m.text)+'</p>'+(m.reply?'<b>Moderação</b><p>'+esc(m.reply)+'</p>':admin?form('reply',field('Resposta','text'),'Responder',m.id):'Aguardando resposta')+'</article>').join('')
$('#view').innerHTML=(page==='Cardápio'?'':'<h1>'+esc(page)+'</h1>')+html+(page==='Cardápio'&&chosen().length?btn('Ver carrinho     ·     '+br(sum()),'go','Carrinho','checkout'):'')}
async function refresh(poll=false){let v=await call('state');if(poll&&busy)return
for(let o of v.orders)if(v.me&&o.stage===2&&previous[o.ticket]<2){toast('Pedido '+o.ticket+' pronto!');navigator.vibrate?.([300,120,300])}
previous=Object.fromEntries(v.orders.map(o=>[o.ticket,o.stage]))
if(poll&&page==='Cardápio'&&v.role===s.role){
 if(JSON.stringify(v.banners)!==JSON.stringify(s.banners)){s.banners=v.banners;slide=0;if($('section'))$('section').innerHTML=banner()}
 return
}
if(!poll||v.role!==s.role||(page==='Pedidos'||page==='Canal')&&!$('form:focus-within')&&!$('form.dirty')&&JSON.stringify(v)!==JSON.stringify(s)){s=v;render()}}
async function run(fn){if(busy)return;busy=true;try{await fn()}catch(e){toast(e.message)}finally{busy=false}}
document.onclick=e=>e.target.closest("[data-do]")&&run(async()=>{let b=e.target.closest('[data-do]');if(!b)return;let {do:a,key:k}=b.dataset
if(a==='go'){go(k);await refresh();return}
if(a==='account'){if(s.role){edit='';editingBanner='';preview=null;await call('logout');cart={};token=crypto.randomUUID();page='Cardápio';await refresh()}else go('Entrar');return}
if(a==='export')return exportSheet(s.products)
if(a==='add'||a==='sub'){cart[k]=Math.min(50,(cart[k]||0)+(a==='add'?1:-1));if(!cart[k])delete cart[k];token=crypto.randomUUID()}
if(a==='cat')cat=k
if(a==='pause')paused=!paused
if(a==='slide')slide++
if(a==='campaign'){editingBanner=k;render();$('#campaign').scrollIntoView();return}
if(['toggle','delete','up'].includes(a)){
 if(a==='delete'&&!confirm('Excluir este banner?'))return
 await call('banner',{mode:a,id:k,revision:s.bannerAdmin.find(b=>b.id===k).revision})
 editingBanner='';await refresh();$('#campaign').scrollIntoView();return
}
if(a==='edit'){edit=k;scrollTo(0,0)}
if(a==='import'){await call('products',{rows:preview});preview=null;toast('Catálogo atualizado');return refresh()}
if(['next','credit','cancel'].includes(a)){if(a==='cancel'&&!confirm('Cancelar '+k+'?'))return;await call(a,{ticket:k,stage:s.orders.find(o=>o.ticket===k)?.stage,id:+k,credit:!s.users.find(u=>u.id===+k)?.credit});return refresh()}
render()})
document.oninput=e=>{e.target.form?.classList.add('dirty');if(e.target.name==='tip')$('#total').textContent='Total '+br(sum()+Math.round(+e.target.value*100))}
document.onchange=e=>{if(e.target.name==='photo'&&e.target.files.length)run(async()=>{const el=$('#picture');el.textContent='';const src=await photo(e.target.files[0]);el.innerHTML='<img width="210" alt="Prévia da foto" src="'+src+'">' });if(e.target.id==='file')run(async()=>{preview=null;$('#preview').textContent='Lendo…';try{preview=await readSheet(e.target.files[0]);let n=preview.filter(p=>s.products.some(x=>x.sku===p.sku)).length;$('#preview').innerHTML='<p>'+n+' atualizações e '+(preview.length-n)+' inclusões</p>'+preview.map(p=>esc(p.sku)+' · '+esc(p.name)+' · '+br(unit(p))).join('<br>')+'<br>'+btn('Confirmar importação','import','','primary')}catch(err){$('#preview').textContent=err.message}})}
document.onsubmit=e=>{e.preventDefault();run(async()=>{let f=e.target,{act:a,key:k}=f.dataset,d=Object.fromEntries(new FormData(f))
if(a==='buy'){d.tip=Math.round(+d.tip*100);Object.assign(d,{total:sum()+d.tip,token,cart})}
if(a==='receive'){d.value=Math.round(+d.value*100);d.paid=s.orders.find(o=>o.ticket===k).paid}
if(a==='banner'){
 d.mode='save';d.enabled=d.enabled==='yes';d.revision=s.bannerAdmin.find(item=>item.id===k)?.revision
 for(const key of ['start','end'])d[key]=d[key]?new Date(d[key]).getTime():null
}
if(a==='product'){let file=d.photo;delete d.photo;if(file.size)d.photo=await photo(file);else if(d.remove==='remove')d.photo='';d={rows:[{...d,price:Math.round(+d.price*100),off:+d.off,active:d.active==='sim'}]};a='products'}
let v=await call(a,{...d,ticket:k,id:k});if(v.role)page=v.role==='cliente'?(chosen().length?'Carrinho':'Cardápio'):'Pedidos'
if(v.ticket){page='Pedidos';cart={};token=crypto.randomUUID()}
if(a==='banner')editingBanner=''
if(a==='products')edit=''
await refresh();if(a==='banner'){$('#campaign').scrollIntoView();toast('Banner salvo');return}toast(v.ticket?'Pedido '+v.ticket+' confirmado':'Tudo certo');scrollTo(0,0)})}
run(()=>refresh());setInterval(()=>{if(!paused&&$('section')){slide++;$('section').innerHTML=banner()}},7000)
setInterval(()=>{if(!busy&&(s.role||page==='Cardápio'))refresh(true).catch(()=>toast('Sem conexão. Tentando novamente…'))},4000)
