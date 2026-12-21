async function exportSheet(){
let {xlsx}=await call('export'),link=document.createElement('a')
link.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(xlsx),c=>c.charCodeAt(0))],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));link.download='Produtos.xlsx';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)}
async function readSheet(file){
if(!file||file.size>5000000)throw Error('Selecione um XLSX de até 5 MB')
let data=new Uint8Array(await file.arrayBuffer()),v=new DataView(data.buffer),dec=new TextDecoder(),u=i=>v.getUint16(i,true),n=i=>v.getUint32(i,true),files={}
let end=data.length-22;while(end>=0&&n(end)!==0x06054b50)end--
if(end<0||u(end+10)>200)throw Error('Arquivo XLSX inválido')
for(let i=n(end+16);i<end;){if(n(i)!==0x02014b50)throw Error('Arquivo inválido')
let name=dec.decode(data.slice(i+46,i+46+u(i+28))),start=n(i+42),pos=start+30+u(start+26)+u(start+28)
if(/^xl\/(sharedStrings|workbook|_rels\/workbook.xml.rels|worksheets\/sheet\d+|worksheets\/s\d+)(\.xml)?$/.test(name)){
if(n(i+24)>6000000)throw Error('Planilha muito grande')
let bytes=data.slice(pos,pos+n(i+20))
if(u(i+10)===8){let stream=new ReadableStream({start(c){c.enqueue(bytes);c.close()}}).pipeThrough(new DecompressionStream('deflate-raw')),reader=stream.getReader(),parts=[],len=0;while(true){let r=await reader.read();if(r.done)break;len+=r.value.length;if(len>6000000){reader.cancel();throw Error('Planilha muito grande')}parts.push(r.value)}bytes=Uint8Array.from(parts.flatMap(x=>Array.from(x))).buffer}
files[name]=new DOMParser().parseFromString(dec.decode(bytes),'application/xml')}
i+=46+u(i+28)+u(i+30)+u(i+32)}
let sheet=files['xl/workbook.xml']?.querySelector('sheet[name="Produtos"]'),id=sheet?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'),target=Array.from(files['xl/_rels/workbook.xml.rels']?.getElementsByTagName('Relationship')||[]).find(r=>r.getAttribute('Id')===id)?.getAttribute('Target')
let xml=files[target?.startsWith('/')?target.slice(1):'xl/'+target]
if(!xml||xml.querySelector('f'))throw Error('Use a aba Produtos sem fórmulas')
let shared=[...files['xl/sharedStrings.xml']?.querySelectorAll('si')||[]].map(x=>x.textContent),seen=new Set(),rows=[]
for(let r of xml.querySelectorAll('sheetData row')){let a=Array(8).fill(''),line=r.getAttribute('r')
for(let c of r.querySelectorAll('c')){let j=c.getAttribute('r').charCodeAt(0)-65,x=c.querySelector('v')?.textContent??c.querySelector('is')?.textContent??'';if(j<8)a[j]=(c.getAttribute('t')==='s'?shared[+x]:x).trim()}
if(line==='1'){if(a.join()!=='sku,nome,categoria,descricao,preco_brl,desconto_pct,ativo,imagem_url')throw Error('Confira os cabeçalhos');continue}
if(!a.some(Boolean))continue
let [sku,name,cat,desc,p,d,active,url]=a,price=Math.round(+p*100),off=+d
if(!/^[A-Z0-9-]{1,30}$/.test(sku)||!name||!cat||seen.has(sku)||!(price>0)||Math.abs(+p*100-price)>.00001||!d||!Number.isInteger(off)||off<0||off>100||!['SIM','NÃO'].includes(active)||url&&url!=='media:'+sku)throw Error('Linha '+line+': verifique os dados, duplicatas e referências locais de imagem.')
seen.add(sku);rows.push({sku,name,cat,desc,price,off,active:active==='SIM'})}
if(!rows.length||rows.length>500)throw Error('Use entre 1 e 500 produtos')
return rows}
