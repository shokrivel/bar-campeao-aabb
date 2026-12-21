function endpoint(ip){
 const octets=ip.trim().split('.')
 if(octets.length!==4||octets.some(n=>! /^(0|[1-9]\d{0,2})$/.test(n)||+n>255))throw Error('IP inválido')
 const [a,b]=octets.map(Number)
 if(!(a===10||a===192&&b===168||a===172&&b>=16&&b<=31))throw Error('Use o IP privado indicado no painel.')
 return 'https://'+octets.join('.')+':8443/api'
}
module.exports=endpoint
