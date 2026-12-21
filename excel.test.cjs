const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {pathToFileURL}=require('node:url')
const {execFileSync}=require('node:child_process')
const book=require('./export.cjs')
const example={sku:'X-1',name:'Pao & queijo <M>',cat:'Lanches',desc:'Teste',price:1099,off:5,active:false}
const fixtures=[fs.readFileSync('Produtos_Clube.xlsx'),book([example]),book([example,example]),book([{...example,desc:'x'.repeat(251)}]),book([{...example,price:1000001}])]
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'excel-check-'))
const page=path.join(dir,'check.html')
fs.writeFileSync(page,`<!doctype html><meta charset="utf-8"><body><script>
${fs.readFileSync('public/excel.js','utf8')}
const files=${JSON.stringify(fixtures.map(x=>x.toString('base64')))}
const read=i=>readSheet(new Blob([Uint8Array.from(atob(files[i]),x=>x.charCodeAt(0))]))
;(async()=>{
 const template=await read(0)
 if(template[0].sku!=='LAN-001'||template[0].price!==1250)throw Error('template')
 const actual=await read(1)
 if(JSON.stringify(actual)!==JSON.stringify([${JSON.stringify(example)}]))throw Error('round trip')
 for(let i=2;i<files.length;i++){
   try{await read(i)}catch(e){if(e.message.includes('Linha'))continue;throw e}
   throw Error('accepted invalid fixture '+i)
 }
 document.body.textContent='PASS'
})().catch(e=>document.body.textContent='FAIL '+e.message)
</script></body>`)
const browser=process.env.CHROME_BIN||'google-chrome'
const result=execFileSync(browser,['--headless','--disable-gpu','--no-first-run','--user-data-dir='+path.join(dir,'profile'),'--virtual-time-budget=8000','--dump-dom',pathToFileURL(page).href],{timeout:30000,encoding:'utf8',windowsHide:true})
if(!result.includes('<body>PASS</body>'))throw Error(result.slice(0,220))
console.log('OK XLSX: template, round trip, duplicates, length and price limits')
