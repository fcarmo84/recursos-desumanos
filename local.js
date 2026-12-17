import {createServer} from 'node:http'
import {randomUUID,randomBytes} from 'node:crypto'
import {networkInterfaces} from 'node:os'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
const docs=fileURLToPath(new URL('./docs',import.meta.url))
import {validRoom,idFor,taken} from './rooms.js'
import {game,initial} from './game.js'
fs.mkdirSync('.rd',{recursive:true,mode:0o700})
if(!fs.existsSync('.rd/code'))fs.writeFileSync('.rd/code',randomBytes(12).toString('hex'),{mode:0o600})
const secret=process.env.CREATE_CODE||fs.readFileSync('.rd/code','utf8').trim()
const port=Number(process.env.PORT||8787)
let nets={};try{nets=networkInterfaces()}catch{}
const hosts=['localhost','127.0.0.1',...Object.values(nets).flat().filter(a=>!a.internal&&a.family==='IPv4').map(a=>a.address)].map(h=>h+':'+port)
createServer(async(req,res)=>{
 const send=x=>res.end(JSON.stringify(x))
 res.setHeader('Cache-Control','no-store')
 try{
  if(!hosts.includes(req.headers.host))throw Error('Endereço inválido.')
  if(req.method==='GET'){
   const path=req.url.split('?')[0].replace(/^\/(?:s\d{4,10}\/?)?$/,'/index.html')
   if(!/^\/(index.html|app.js|routes.js|questions.js|qr.js|style.css|config.js)$/.test(path)){res.writeHead(404);return res.end()}
   res.setHeader('Content-Type',({'js':'text/javascript','css':'text/css','html':'text/html'})[path.split('.')[1]]+'; charset=utf-8')
   return res.end(path==='/config.js'?'const API=""':fs.readFileSync(docs+path))
  }
  res.setHeader('Content-Type','application/json')
  if(req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host||req.headers['content-type']!=='application/json')throw Error('Pedido inválido.')
  let body='';req.setEncoding('utf8')
  for await(const part of req){body+=part;if(body.length>1500)throw Error('Pedido demasiado grande.')}
  const b=JSON.parse(body),id=b.op==='create'?idFor(b.number,randomUUID):b.room
  if(!validRoom(id))throw Error('Sala inválida.')
  const path='.rd/'+id+'.json'
  const save=s=>{fs.writeFileSync(path+'.tmp',JSON.stringify(s),{mode:0o600});fs.renameSync(path+'.tmp',path)}
  if(b.op==='create'){
   if(!secret||b.code!==secret)return send({error:'Código de criação inválido.'})
   if(fs.existsSync(path))return send({error:taken})
   const key=randomUUID();save(initial(String(b.title||'Jantar da equipa').slice(0,60),key,b.hostName,randomUUID));return send({room:id,key})
  }
  if(!fs.existsSync(path))return send({error:'Sala inexistente ou encerrada.'})
  const s=JSON.parse(fs.readFileSync(path))
  if(!s)return send({error:'Sala encerrada.'})
  if(b.op==='delete'&&b.key===s.admin){save(null);return send({deleted:true})}
  const previous=s.phase
  const out=game(s,b,Date.now(),randomUUID)
  if(b.op!=='read'||previous!==s.phase)save(s)
  send(out)
 }catch(e){send({error:e.code?'Erro de ficheiro':e.message})}
}).listen(port,'0.0.0.0',()=>console.log('Código privado de criação:',secret,'\nAbre o endereço da rede Wi-Fi no PC antes de imprimir o QR:\n',hosts.map(h=>'http://'+h+'/').join('\n')))
