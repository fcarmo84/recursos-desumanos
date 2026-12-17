import {DurableObject} from "cloudflare:workers"
import {validRoom,idFor,taken} from './rooms.js'
import {game,initial} from './game.js'
const uuid=()=>crypto.randomUUID()
const reply=data=>Response.json(data)
export default {
 async fetch(req,env){
  const origin=req.headers.get('Origin')
  if(!env.ORIGIN||origin!==env.ORIGIN)return new Response('Origem inválida',{status:403})
  const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'}
  if(req.method==='OPTIONS')return new Response(null,{headers})
  try{
   if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json'))throw Error()
   const raw=await req.text()
   if(raw.length>1500)throw Error()
   const b=JSON.parse(raw)
   let id=b.room
   if(b.op==='create'){
    if(!env.CREATE_CODE||b.code!==env.CREATE_CODE)return Response.json({error:'Código de criação inválido.'},{headers})
    try{id=idFor(b.number,uuid)}catch(e){return Response.json({error:e.message},{headers})}
   }
   if(!validRoom(id))throw Error()
   const stub=env.ROOMS.get(env.ROOMS.idFromName(id))
   const r=await stub.fetch('https://room.local/',{method:'POST',body:JSON.stringify({...b,room:id,code:undefined})})
   return Response.json(await r.json(),{headers})
  }catch{return Response.json({error:'Pedido inválido ou serviço indisponível.'},{headers})}
 }
}
export class Room extends DurableObject{
 constructor(ctx,env){
  super(ctx,env)
  this.db=ctx.storage.sql
  this.db.exec('CREATE TABLE IF NOT EXISTS room (id INTEGER PRIMARY KEY, data TEXT)')
 }
 async fetch(req){
  const b=await req.json()
  const row=this.db.exec('SELECT data FROM room WHERE id=1').toArray()[0]
  const save=s=>this.db.exec('INSERT OR REPLACE INTO room VALUES(1,?)',JSON.stringify(s))
  if(b.op==='create'&&row)return reply({error:taken})
  if(b.op==='create'){
   const key=uuid()
   save(initial(String(b.title||'Jantar da equipa').slice(0,60),key,b.hostName,uuid))
   return reply({room:b.room,key})
  }
  if(!row||row.data==='null')return reply({error:'Sala inexistente ou encerrada.'})
  const s=JSON.parse(row.data)
  if(b.op==='delete'&&b.key===s.admin){save(null);return reply({deleted:true})}
  try{
   const previous=s.phase
   const res=game(s,b,Date.now(),uuid)
   if(b.op!=='read'||previous!==s.phase)save(s)
   return reply(res)
  }catch(e){return reply({error:e.message})}
 }
}
