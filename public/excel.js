async function exportSheet(){
let {xlsx}=await call('export'),link=document.createElement('a')
link.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(xlsx),c=>c.charCodeAt(0))],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));link.download='Produtos.xlsx';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)}
async function readSheet(file){
if(!file||file.size>5000000)throw Error('Selecione um XLSX de até 5 MB')
let data=new Uint8Array(await file.arrayBuffer()),v=new DataView(data.buffer),dec=new TextDecoder(),u=i=>v.getUint16(i,true),n=i=>v.getUint32(i,true),files=Object.create(null),expanded=0
let end=data.length-22;while(end>=0&&n(end)!==0x06054b50)end--
if(end<0||u(end+10)>200)throw Error('Arquivo XLSX inválido')
for(let i=n(end+16);i<end;){if(n(i)!==0x02014b50)throw Error('Arquivo inválido')
let name=dec.decode(data.slice(i+46,i+46+u(i+28))),start=n(i+42),pos=start+30+u(start+26)+u(start+28)
if(/^xl\/(sharedStrings|workbook|_rels\/workbook.xml.rels|worksheets\/sheet\d+|worksheets\/s\d+)(\.xml)?$/.test(name)){
if(files[name]||![0,8].includes(u(i+10))||n(start)!==0x04034b50)throw Error('Estrutura de planilha inválida')
if(n(i+24)>6000000||(expanded+=n(i+24))>12000000)throw Error('Planilha muito grande')
let bytes=data.slice(pos,pos+n(i+20))
if(u(i+10)===8){let stream=new ReadableStream({start(c){c.enqueue(bytes);c.close()}}).pipeThrough(new DecompressionStream('deflate-raw')),reader=stream.getReader(),parts=[],len=0;while(true){let r=await reader.read();if(r.done)break;len+=r.value.length;if(len>n(i+24)){reader.cancel();throw Error('Planilha muito grande')}parts.push(r.value)}bytes=new Uint8Array(len);let cursor=0;for(const part of parts){bytes.set(part,cursor);cursor+=part.length}}
if(bytes.length!==n(i+24))throw Error('Arquivo incompleto')
const doc=new DOMParser().parseFromString(dec.decode(bytes),'application/xml')
if(doc.querySelector('parsererror'))throw Error('Planilha corrompida')
files[name]=doc}
i+=46+u(i+28)+u(i+30)+u(i+32)}
let sheet=files['xl/workbook.xml']?.querySelector('sheet[name="Produtos"]'),id=sheet?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'),target=Array.from(files['xl/_rels/workbook.xml.rels']?.getElementsByTagName('Relationship')||[]).find(r=>r.getAttribute('Id')===id)?.getAttribute('Target')
let xml=files[target?.startsWith('/')?target.slice(1):'xl/'+target]
if(!xml||xml.querySelector('f'))throw Error('Use a aba Produtos sem fórmulas')
let shared=[...files['xl/sharedStrings.xml']?.querySelectorAll('si')||[]].map(x=>x.textContent),seen=new Set(),rows=[],header=false
for(let r of xml.querySelectorAll('sheetData row')){let a=Array(8).fill(''),line=r.getAttribute('r')
const columns=new Set()
for(const c of r.querySelectorAll('c')){
 const ref=c.getAttribute('r')||''
 const x=c.querySelector('v')?.textContent??c.querySelector('is')?.textContent??''
 if(!/^[A-H][1-9][0-9]*$/.test(ref)||ref.slice(1)!==line){
   if(x.trim())throw Error('Linha '+line+': use apenas as colunas A a H')
   continue
 }
 if(columns.has(ref)||c.getAttribute('t')==='e')throw Error('Confira a célula '+ref)
 columns.add(ref)
 const value=c.getAttribute('t')==='s'?shared[+x]:x
 if(value===undefined)throw Error('Texto inválido em '+ref)
 a[ref.charCodeAt(0)-65]=value.trim()
}
if(!header&&line!=='1')throw Error('Insira os cabeçalhos na primeira linha')
if(line==='1'){if(header||a.join()!=='sku,nome,categoria,descricao,preco_brl,desconto_pct,ativo,imagem_url')throw Error('Confira os cabeçalhos');header=true;continue}
if(!a.some(Boolean))continue
let [sku,name,cat,desc,p,d,active,url]=a,price=Math.round(+p*100),off=+d
if(!/^[A-Z0-9-]{1,30}$/.test(sku)||!name||name.length>90||!cat||cat.length>90||desc.length>250||price>1000000||seen.has(sku)||!(price>0)||Math.abs(+p*100-price)>.00001||!d||!Number.isInteger(off)||off<0||off>100||!['SIM','NÃO'].includes(active)||url&&url!=='media:'+sku)throw Error('Linha '+line+': verifique os dados, duplicatas e referências locais de imagem.')
seen.add(sku);rows.push({sku,name,cat,desc,price,off,active:active==='SIM'})}
if(!header||!rows.length||rows.length>500)throw Error('Use entre 1 e 500 produtos')
return rows}
