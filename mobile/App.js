import './global.css';
import React,{useState,useEffect,useRef} from 'react';
import {Text,View,Pressable,ScrollView,TextInput,Alert,Vibration,Linking,AppState,StatusBar} from 'react-native';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import {Image} from 'expo-image';
import {randomUUID} from 'expo-crypto';
import logo from './logo';

const {poll,newlyReady}=require('./sync');
const offline=process.env.EXPO_PUBLIC_DEMO==='1';
const demo=offline?require('./demo')():null;
const usb=process.env.EXPO_PUBLIC_USB==='1';
let pairCode='';
let url=usb?'http://127.0.0.1:3877/api':process.env.EXPO_PUBLIC_API_URL||'http://127.0.0.1:3877/api';
async function api(action,data={}){
  if(demo)return demo(action,data);
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),8000);
  try{
  const res=await fetch(url,{signal:controller.signal,method:'POST',credentials:'include',headers:{'Content-Type':'application/json',...(pairCode?{'X-Club-Pair':pairCode}:{})},body:JSON.stringify({...data,action})});
  const value=await res.json();
  if(!res.ok) throw Error(value.error);
  return value;
  }finally{clearTimeout(timer)}
}
const price=p=>Math.round(p.price*(100-p.off)/100);
const money=v=>'R$ '+(v/100).toFixed(2).replace('.',',');
function Action({title,onPress,primary=false}){
  return <Pressable accessibilityRole="button" onPress={onPress} className={primary?'rounded-xl bg-club px-4 py-3 active:opacity-70':'rounded-xl bg-blue-50 px-3 py-3 active:opacity-70'}>
    <Text className={primary?'text-center font-bold text-white':'text-center font-bold text-club'}>{title}</Text>
  </Pressable>;
}
function Choices({options,value,choose}){
  return <ScrollView horizontal showsHorizontalScrollIndicator={false}>
    {Object.entries(options).map(([key,name])=><Pressable key={key} onPress={()=>choose(key)} className={key===value?'mr-5 border-b-2 border-club py-3':'mr-5 py-3'}>
      <Text className={key===value?'font-bold text-club':'font-medium text-slate-500'}>{name}</Text>
    </Pressable>)}
  </ScrollView>;
}
const dict=arr=>Object.fromEntries(arr.map(t=>[t,t]));
export default function App(){
  const [address,setAddress]=useState(''),[code,setCode]=useState(''),[setup,showSetup]=useState(false)
  const [s,set]=useState(null),[page,go]=useState('Cardápio'),[category,filter]=useState('Todos');
  const [bag,update]=useState({}),[slide,rotate]=useState(0),[pause,hold]=useState(false);
  const [fields,write]=useState({}),[signup,toggle]=useState(false),[err,report]=useState('');
  const [reset,setReset]=useState(false),[recovery,setRecovery]=useState('');
  const [place,locate]=useState('C'),[pay,method]=useState('Presencial'),[person,assign]=useState('Sem gorjeta');
  const token=useRef(null),last=useRef({}),lock=useRef(false),seq=useRef(0);
  async function refresh(){
    const id=++seq.current;
    try{
      const v=await api('state');
      if(id!==seq.current)return;
      if(!v.me&&last.current.signedIn){write({});setRecovery('');update({});method('Presencial');assign('Sem gorjeta');token.current=null}
      if(v.me)for(const o of newlyReady(last.current,v.orders)){
        Vibration.vibrate(400);Alert.alert('Pedido pronto',o.ticket+' • '+v.places[o.place]);
      }
      last.current=Object.fromEntries(v.orders.map(o=>[o.ticket,o.stage]));
      last.current.signedIn=!!v.me;set(v);report('');return true;
    }catch{
      if(id!==seq.current)return;
      report(pairCode?'Reconectando... Confira o IP e o código do computador.':'Reconectando... Confira se o servidor está aberto.');
      return false;
    }
  }
  useEffect(()=>{
    let stop;
    function change(state){
      stop?.();++seq.current;
      if(state==='active')stop=poll(()=>lock.current?true:refresh(),usb?3000:5000);
    }
    const sub=AppState.addEventListener('change',change);
    change(AppState.currentState||'active');
    return ()=>{sub.remove();stop?.();++seq.current};
  },[]);
  useEffect(()=>{if(pause)return;const t=setInterval(()=>rotate(i=>i+1),7000);return()=>clearInterval(t)},[pause]);
  async function run(action,data,next){
    if(lock.current)return;
    lock.current=true;++seq.current;
    try{
      const response=await api(action,data);
      if(action==='buy'&&response.checkout&&!response.ticket)Alert.alert('Pagamento pendente','Abra o pagamento em Meus pedidos. A senha será gerada após a confirmação.');
      else if(usb&&action==='buy')Alert.alert('Pedido confirmado',response.ticket+' · '+s.places[data.place]);
      if(action==='newCode'){setRecovery(response.code);write(f=>({...f,current:'',pass:''}));return}
      setRecovery('');setReset(false);toggle(false);
      if(['recover','changePassword'].includes(action))Alert.alert('Senha alterada','Entre de novo.');
      if(['logout','logoutAll','recover','changePassword','buy'].includes(action)){update({});token.current=null;method('Presencial');assign('Sem gorjeta')}
      write({});await refresh();go(next);
    }catch(e){Alert.alert('Confira os dados',e.message)}finally{lock.current=false}
  }
  function switchServer(wifi){
    if(lock.current)return;
    try{
      if(wifi&&!/^\d{8}$/.test(code))throw Error('Informe os oito dígitos do código.')
      url=wifi?require('./endpoint')(address):'http://127.0.0.1:3877/api'
      pairCode=wifi?code:''
      ++seq.current;last.current={};token.current=null;set(null);update({});write({});setRecovery('');setCode('');report('');go('Cardápio');showSetup(false);refresh()
    }catch(e){Alert.alert('Conexão',e.message)}
  }
  if(usb&&(!s||setup))return <SafeAreaProvider><SafeAreaView className="flex-1 bg-paper"><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:24}}>
    <Image source={logo} contentFit="contain" style={{width:84,height:84}}/>
    <Text className="my-4 text-2xl font-bold text-ink">Conectar ao Bar Campeão</Text>
    <Text className="mb-3 text-slate-600">No emulador ou por cabo, use a conexão USB. Na rede do clube, informe os dados exibidos pelo computador.</Text>
    {!!err&&<Text className="mb-3 text-ink">{err}</Text>}
    <Action title="Emulador ou USB" onPress={()=>switchServer(false)}/>
    <Text className="my-4 font-bold text-ink">Wi-Fi · HTTPS</Text>
    <TextInput className="mb-3 rounded-xl bg-white p-4 text-ink" placeholder="IP do computador" placeholderTextColor="#64748b" value={address} onChangeText={setAddress} keyboardType="numbers-and-punctuation"/>
    <TextInput className="mb-3 rounded-xl bg-white p-4 text-ink" placeholder="Código de 8 dígitos" placeholderTextColor="#64748b" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={8} secureTextEntry/>
    <Action title="Conectar por Wi-Fi" primary onPress={()=>switchServer(true)}/>
    {s&&<Action title="Voltar" onPress={()=>showSetup(false)}/>}
  </ScrollView></SafeAreaView></SafeAreaProvider>
  if(!s)return <SafeAreaProvider><SafeAreaView className="flex-1 justify-center bg-paper p-6"><Text className="mb-4 text-xl font-bold text-ink">{err||'Bar Campeão - AABB'}</Text><Action title="Atualizar" onPress={refresh}/></SafeAreaView></SafeAreaProvider>;
  const products=s.products.filter(p=>p.active),items=products.filter(p=>bag[p.sku]);
  const subtotal=items.reduce((a,p)=>a+bag[p.sku]*price(p),0);
  const tip=person==='Sem gorjeta'?0:Math.round(Number((fields.tip||'0').replace(',','.'))*100);
  const [title,detail]=s.banners[slide%s.banners.length].split('|');
  function change(p,d){
    token.current=null;
    update(b=>({...b,[p.sku]:Math.max(0,Math.min(50,(b[p.sku]||0)+d))}));
  }
  function input(k,label,secure=false){
    return <TextInput className="mb-3 rounded-xl border border-slate-300 bg-white p-4 text-ink" placeholder={label} placeholderTextColor="#64748b" value={fields[k]||''} autoCapitalize="none" secureTextEntry={secure} onChangeText={v=>write(f=>({...f,[k]:v}))}/>;
  }
  function row(p){
    return <View key={p.sku} className="flex-row items-center gap-3 border-b border-slate-200 py-5">
      {!!p.photo&&<Image source={{uri:p.photo}} style={{width:64,height:76,borderRadius:9}}/>}
      <View className="flex-1">
        {!!p.off&&<Text className="mb-1 self-start rounded bg-gold px-2 py-1 text-xs font-bold text-ink">−{p.off}%</Text>}
        <Text className="text-lg font-bold text-ink">{p.name}</Text>
        <Text className="mt-1 text-sm text-slate-600">{p.desc}</Text>
      </View>
      <View className="items-end gap-2">
        <Text className="font-bold text-ink">{money(price(p))}</Text>
        {bag[p.sku]?<View className="flex-row items-center gap-2"><Action title="−" onPress={()=>change(p,-1)}/><Text>{bag[p.sku]}</Text><Action primary title="+" onPress={()=>change(p,1)}/></View>:<Action primary title="Adicionar +" onPress={()=>change(p,1)}/>}
      </View>
    </View>;
  }
  function personal(){
    return <>{input('name','Nome completo')}{input('nick','Apelido no clube')}
      {s.profile?.end?<Text className="mb-3">CPF •••.•••.•••-{s.profile.end}</Text>:input('cpf','CPF de teste')}
      {input('phone','Celular com DDD')}
      <Text className="text-ink">Autorizar avisos futuros por WhatsApp?</Text>
      <Choices options={{no:'Não',yes:'Sim'}} value={fields.consent?'yes':'no'} choose={v=>write(f=>({...f,consent:v==='yes'}))}/>
    </>
  }
  function openAccount(){
    write(s.me?{name:s.me.name,nick:s.me.nick,email:s.me.email,phone:s.profile?.phone||'',consent:!!s.profile?.consent}:{})
    setRecovery('');toggle(false);setReset(false);go('Conta')
  }
  const needsLogin=!s.me&&page!=='Cardápio'&&page!=='Carrinho';
  return <SafeAreaProvider><SafeAreaView className="flex-1 bg-paper">
    <StatusBar barStyle="dark-content"/>
    <View className="flex-row items-center gap-3 px-5 py-3">
      <Image source={logo} contentFit="contain" style={{width:68,height:68}}/>
      <View className="flex-1"><Text className="text-xl font-black tracking-tight text-ink">Bar Campeão</Text><Text className="text-xs font-bold tracking-widest text-club">AABB</Text></View>
      {offline?<Text className="font-bold text-club">DEMO</Text>:<Action title={s.me?'Meu perfil':'Entrar'} onPress={openAccount}/>}
    </View>
    {usb&&<Pressable onPress={()=>s.me&&!err?Alert.alert('Conexão','Saia da conta antes de trocar de servidor.'):showSetup(true)}><Text className="bg-blue-50 px-4 py-2 text-center text-xs font-bold text-club">{pairCode?'Wi-Fi HTTPS':'Emulador / USB'} · {err?'Reconectar':'Dados de teste · Conexão'}</Text></Pressable>}
    {offline&&<Text className="bg-gold px-4 py-2 text-center text-xs font-bold text-ink">Teste offline • sem envio, cobrança ou dados reais</Text>}
    {!!err&&<View className="bg-gold p-3"><Text className="text-ink">{err}</Text><Action title="Reconectar agora" onPress={()=>{if(!lock.current)refresh()}}/></View>}
    <ScrollView key={page} className="flex-1 px-5" keyboardShouldPersistTaps="handled">
      {page==='Cardápio'&&<>
        <Pressable onPress={()=>rotate(i=>i+1)} className="mb-5 mt-2 rounded-2xl border-l-4 border-gold bg-ink p-5">
          <Text className="text-xs font-bold tracking-widest text-gold">NO CLUBE    /    {slide%s.banners.length+1} DE {s.banners.length}</Text>
          <Text className="my-3 text-3xl font-black tracking-tight text-white">{title}</Text>
          <Text className="text-blue-100">{detail}</Text>
          <Pressable className="mt-3 self-start py-2" onPress={()=>hold(!pause)}><Text className="font-semibold text-gold">{pause?'Retomar':'Pausar'}</Text></Pressable>
        </Pressable>
        <Text className="text-2xl font-black text-ink">Cardápio</Text>
        <Choices options={dict(['Todos',...products.map(p=>p.cat)])} value={category} choose={filter}/>
        {products.filter(p=>category==='Todos'||category===p.cat).map(row)}
      </>}
      {needsLogin&&<>
        <Text className="my-5 text-2xl font-bold text-ink">{reset?'Recuperar senha':signup?'Cadastro de teste':'Minha conta'}</Text>
        <Text className="mb-4 text-slate-600">Use apenas dados fictícios.</Text>
        {signup&&personal()}
        {input('email','E-mail')}
        {reset&&input('code','Código de recuperação',true)}
        {input('pass',reset?'Nova senha':'Senha de teste',true)}
        <Action primary title={reset?'Redefinir senha':signup?'Cadastrar':'Entrar'} onPress={()=>run(reset?'recover':signup?'register':'login',fields,reset?'Conta':items.length?'Carrinho':'Cardápio')}/>
        <Action title={signup||reset?'Voltar ao login':'Criar conta de teste'} onPress={()=>{write({});toggle(!reset&&!signup);setReset(false)}}/>
        {!reset&&!signup&&<Action title="Esqueci a senha" onPress={()=>{write({});setReset(true)}}/>}
      </>}
      {page==='Conta'&&s.me&&<>
        <Text className="my-4 text-2xl font-bold text-ink">Meu perfil</Text>
        {personal()}
        {input('email','E-mail')}
        {input('current','Senha atual',true)}
        <Action primary title="Salvar dados" onPress={()=>run('profile',fields,'Cardápio')}/>
        <Text className="my-4 font-bold text-ink">Segurança · {s.sessionCount} sessões</Text>
        <Text className="mb-4 text-slate-600">Para gerar um código ou trocar a senha, preencha a senha atual acima.</Text>
        <Action title="Gerar código de recuperação" onPress={()=>run('newCode',{current:fields.current},'Conta')}/>
        {!!recovery&&<Text selectable className="my-3 bg-yellow-100 p-3">Guarde agora. Uso único em até 30 dias. {recovery}</Text>}
        {input('pass','Nova senha',true)}
        <Action title="Trocar senha e sair" onPress={()=>run('changePassword',{current:fields.current,pass:fields.pass},'Conta')}/>
        <Action title="Sair desta conta" onPress={()=>run('logout',{},'Cardápio')}/>
        <Action title="Encerrar todas as sessões" onPress={()=>run('logoutAll',{},'Cardápio')}/>
      </>}
      {page==='Carrinho'&&<>
        <Text className="mt-4 text-2xl font-black text-ink">Seu pedido</Text>
        {!items.length?<Text className="my-5">Seu carrinho está vazio.</Text>:<>
          {items.map(row)}
          <Text className="mt-5 font-bold text-ink">Local de entrega</Text>
          <Choices options={s.places} choose={locate} value={place}/>
          <Text className="mt-5 font-bold text-ink">Pagamento</Text>
          <Choices options={dict(['Presencial',...(s.me?.credit?['Fiado']:[]),...(s.online||[])])} choose={method} value={pay}/>
          <Text className="mt-5 font-bold text-ink">Gorjeta</Text>
          <Choices options={dict(['Sem gorjeta',...s.staff])} choose={assign} value={person}/>
          {person!=='Sem gorjeta'&&input('tip','Valor em reais')}
          <Text className="my-5 text-xl font-bold text-ink">Total   {money(subtotal+tip)}</Text>
          <Action primary title={offline?'Simular pedido':s.me?(s.online?.includes(pay)?'Continuar para pagamento':'Confirmar pedido'):'Entrar para finalizar'} onPress={()=>{
            if(!s.me)return openAccount();
            if(!['Presencial',...(s.me.credit?['Fiado']:[]),...(s.online||[])].includes(pay))return Alert.alert('Escolha uma forma de pagamento disponível');
              if(err)return Alert.alert('Sem conexão','Reconecte o celular antes de confirmar.');
            if(!Number.isFinite(tip)||tip<0)return Alert.alert('Revise a gorjeta');
            token.current??=randomUUID();
            run('buy',{cart:Object.fromEntries(items.map(p=>[p.sku,bag[p.sku]])),total:subtotal+tip,tip,person,place,pay,token:token.current},'Pedidos');
          }}/>
        </>}
      </>}
      {page==='Pedidos'&&s.me&&<>
        <Text className="my-4 text-2xl font-black text-ink">Meus pedidos</Text>
        {(s.checkouts||[]).map(c=><View key={c.ref} className="mb-4 rounded-xl bg-white p-4">
          <Text className="text-lg font-bold text-ink">{c.pay} · {money(c.total)}</Text>
          <Text className="my-2 text-ink">{{queued:'Preparando pagamento',creating:'Preparando pagamento',pending:'Aguardando pagamento',review:'Em revisão. Consulte o atendimento antes de tentar novamente.',failed:'Pagamento recusado',expired:'Pagamento expirado'}[c.status]}</Text>
          <Text selectable className="mb-2 text-xs text-slate-600">{c.ref}</Text>
          {c.status==='pending'&&c.url?.startsWith('https://')&&<Action primary title="Abrir pagamento" onPress={()=>Linking.openURL(c.url).catch(()=>Alert.alert('Não foi possível abrir o pagamento'))}/>}
        </View>)}
        {!s.orders.length&&!s.checkouts?.length&&<Text>Nenhum pedido ainda.</Text>}
        {[...s.orders].sort((a,b)=>Number(a.stage>=4)-Number(b.stage>=4)).map(o=><View key={o.ticket} className="mb-4 rounded-xl bg-white p-4">
          <Text className="text-xl font-black text-ink">{o.ticket} · {s.stages[o.stage]}</Text>
          <Text className="my-2">{s.places[o.place]} · {money(o.total)}</Text>
          <View className="my-3 border-l-2 border-gold pl-3">
            {(o.history||[{stage:0,time:o.date}]).map(h=><Text key={h.stage} className={h.stage===o.stage?'font-bold text-club':'text-slate-600'}>
              {new Date(h.time).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})} · {s.stages[h.stage]}
            </Text>)}
          </View>
          {o.items.map(i=><Text key={i.sku}>{i.q} × {i.name}</Text>)}
          {o.notes.map((n,i)=><Text key={i} className="mt-2 bg-yellow-100 p-2">{n}</Text>)}
          {offline&&o.stage<4&&<Action title={'Simular → '+s.stages[o.stage+1]} onPress={()=>run('advance',{ticket:o.ticket,stage:o.stage},'Pedidos')}/>}
          {o.stage<3&&<><Text className="mt-4 font-bold">Alterar destino</Text><Choices options={s.places} value={o.place} choose={p=>p!==o.place&&run('move',{ticket:o.ticket,place:p},'Pedidos')}/></>}
        </View>)}
      </>}
      {page==='Canal'&&s.me&&<>
        <Text className="my-5 text-xl font-bold text-ink">Fale com a moderação</Text>
        {input('text','Mensagem privada')}
        {['Sugestão','Reclamação'].map(kind=><Action key={kind} title={'Enviar '+kind.toLowerCase()} onPress={()=>run('message',{kind,text:fields.text},'Canal')}/>)}
        {s.messages.map(m=><View key={m.id} className="my-2 rounded-xl bg-white p-4"><Text>{m.text}</Text><Text className="mt-2 font-bold text-club">{m.reply||'Aguardando resposta'}</Text></View>)}
      </>}
      <View className="h-10"/>
    </ScrollView>
    {page==='Cardápio'&&!!items.length&&<View className="px-5 py-2"><Action primary title={'Ver carrinho   ·   '+money(subtotal)} onPress={()=>go('Carrinho')}/></View>}
    <View className="flex-row justify-around border-t border-slate-200 bg-white py-1">
      {(offline?['Cardápio','Carrinho','Pedidos']:['Cardápio','Carrinho','Pedidos','Canal']).map(p=><Pressable key={p} className="px-1 py-4" onPress={()=>{write({});setRecovery('');setReset(false);toggle(false);go(p)}}><Text className={page===p?'font-black text-club':'font-medium text-slate-600'}>{p}</Text></Pressable>)}
    </View>
  </SafeAreaView></SafeAreaProvider>;
}
