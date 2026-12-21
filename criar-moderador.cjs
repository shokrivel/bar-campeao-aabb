const {DatabaseSync}=require('node:sqlite')
const path=require('node:path')
const db=new DatabaseSync(path.join(__dirname,'clube.db'),{timeout:3000})
try{
 const username=process.argv[2]
 if(!username)throw Error('Informe o login do moderador.')
 require('./accounts.cjs')(db).provision(username)
 console.log('Login criado. Reinicie o servidor para ativar a conta no painel.')
}finally{db.close()}
