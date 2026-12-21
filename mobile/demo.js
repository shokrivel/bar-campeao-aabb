function createDemo(){
  const products=[
    ['LAN-001','Misto quente','Lanches',1250,0,'Pão tostado, queijo e presunto'],
    ['BEB-001','Suco de laranja','Sucos',1000,10,'Laranja espremida na hora • 300 ml'],
    ['POR-001','Batata frita','Porções',2800,0,'Crocante com sal • 400 g'],
    ['LAN-002','X-salada','Lanches',2350,0,'Hambúrguer, queijo, alface e tomate'],
    ['BEB-002','Água mineral','Bebidas',400,0,'Sem gás • 500 ml'],
    ['LAN-003','Pão de queijo','Lanches',650,0,'Porção individual']
  ].map(([sku,name,cat,price,off,desc])=>({sku,name,cat,price,off,desc,active:true}))
  const state={products,orders:[],messages:[],staff:['Ana','Carlos','Fernanda'],
    me:{nick:'Visitante',credit:false},places:{C:'Churrasqueira',B:'Bar',P:'Piscina'},
    banners:['Teste o cardápio|Monte um pedido de demonstração.','Suco de laranja com 10% de desconto|Feito na hora • 300 ml'],
    stages:['Confirmado','Em preparo','Pronto','Em entrega','Entregue']}
  const tokens=new Map(), counters={C:0,B:0,P:0}
  return async function demo(action,data={}){
    if(action==='state')return JSON.parse(JSON.stringify(state))
    if(action==='buy'){
      if(!data.token||!Object.hasOwn(state.places,data.place))throw Error('Confira o local')
      if(tokens.has(data.token))return tokens.get(data.token)
      const items=Object.entries(data.cart).map(([sku,q])=>{
        const p=products.find(p=>p.sku===sku)
        if(!p||!Number.isInteger(q)||q<1||q>50)throw Error('Quantidade inválida')
        return {sku,q,name:p.name,unit:Math.round(p.price*(100-p.off)/100)}
      })
      const {place,tip,person,total}=data
      if(!items.length||!Number.isSafeInteger(tip)||tip<0||tip>1000000||tip&&!state.staff.includes(person)||
        total!==items.reduce((v,i)=>v+i.unit*i.q,tip))throw Error('Confira o total')
      const ticket=place+(++counters[place]),date=Date.now()
      state.orders.unshift({ticket,date,items,total,tip,person,place,notes:[],stage:0,history:[{stage:0,time:date}]})
      tokens.set(data.token,{ticket})
      return {ticket}
    }
    const order=state.orders.find(o=>o.ticket===data.ticket)
    if(action==='move'&&order&&order.stage<3&&Object.hasOwn(state.places,data.place)){
      order.notes.push(state.places[order.place]+' → '+state.places[data.place])
      order.place=data.place;return {}
    }
    if(action==='advance'&&order&&order.stage===data.stage&&order.stage<4){
      order.history.push({stage:++order.stage,time:Date.now()});return {}
    }
    throw Error('Ação indisponível na demonstração')
  }
}
module.exports=createDemo
