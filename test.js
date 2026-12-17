import vm from 'node:vm'
import {spawn} from 'node:child_process'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const dir=mkdtempSync(join(tmpdir(),'rd-')),code=randomUUID(),origin='http://127.0.0.1:18885'
let server
async function start(){
 server=spawn(process.execPath,[fileURLToPath(new URL('./local.js',import.meta.url))],{cwd:dir,env:{...process.env,PORT:'18885',CREATE_CODE:code}})
 await once(server.stdout,'data')
}
async function stop(){server.kill();await once(server,'exit')}
let room,key
async function api(op,b={}){
 const r=await fetch(origin+'/api',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({room,key,op,...b})})
 return r.json()
}
try{
 await start()
 assert.ok((await api('create',{code:'no'})).error)
 const publicURL='https://fcarmo84.github.io/recursos-desumanos/s1234'
 const route=Function(readFileSync('docs/routes.js','utf8')+';return roomRoute')()
 assert.equal(route(publicURL).room,'1234')
 assert.equal(route(publicURL+'/').link('1234'),publicURL)
 assert.equal(route(publicURL+'#host=private').link('1234'),publicURL)
 assert.equal(route(origin+'/').link('1234'),origin+'/s1234')
 const live='https://jogos.p2025.pt'
 for(const path of ['/admin','/admin/','/s1234','/t1234#view=demo','/Inicio.aspx']){
  assert.equal(route(live+path).link('1234'),live+'/s1234')
 }
 assert.equal(route(live+'/t1234').room,'1234')
 const combined=await api('create',{code,hostName:'Filipe',title:'Almoço'})
 const adm=(op,fields={})=>api(op,{room:combined.room,key:combined.key,...fields})
 const guest=(op,person,fields={})=>adm(op,{key:person,...fields})
 const a=await guest('join',null,{name:'Ana'})
 const lobby=await adm('read')
 assert.equal(lobby.who,'Filipe')
 assert.equal(lobby.roster[0].self,true)
 assert.equal(lobby.count,2)
 const hostId=lobby.roster[0].id, ana=lobby.roster[1].id
 assert.ok((await adm('remove',{id:hostId})).error)
 assert.ok((await guest('lock',a.token)).error)
 const reading=await adm('draw',{deck:'B'})
 const mid=await guest('join',null,{name:'Rui'})
 assert.equal(mid.phase,'waiting')
 assert.ok(!mid.card&&!mid.options&&!mid.roster)
 const lateId=(await adm('read')).roster.find(p=>p.waiting).id
 const other=await adm('pass',{round:reading.round})
 assert.notEqual(other.reader,reading.reader)
 assert.notEqual(other.reader,'Rui')
 assert.equal(other.mine,other.reader==='Filipe')
 const opened=await adm('ready',{round:reading.round})
 assert.deepEqual(opened.options,[{id:hostId,name:'Filipe',self:true},{id:ana,name:'Ana'}])
 const fields={round:reading.round,target:ana}
 assert.ok((await guest('vote',mid.token,fields)).error)
 assert.ok((await adm('vote',{...fields,target:lateId})).error)
 const phone=await guest('read',a.token)
 assert.deepEqual(phone.options,[{id:ana,name:'Ana',self:true},{id:hostId,name:'Filipe'}])
 assert.equal((await guest('vote',a.token,fields)).votes,1)
 assert.ok((await guest('vote',a.token,{...fields,target:hostId})).error)
 assert.equal((await adm('vote',fields)).votes,2)
 assert.ok((await adm('vote',fields)).error)
 await adm('lock')
 assert.ok((await guest('join',null,{name:'Maria'})).error)
 await adm('lock')
 const m=await guest('join',null,{name:'Maria'})
 assert.equal(m.phase,'waiting')
 await adm('remove',{id:ana})
 const medals=await adm('show')
 assert.equal(medals.eligibleCount,2)
 assert.equal(medals.podium[0].name,'Ana')
 const nextVote=await adm('start',{card:'B01'})
 assert.deepEqual(nextVote.options.map(x=>x.name),['Filipe','Rui','Maria'])
 assert.equal((await guest('read',mid.token)).phase,'vote')
 assert.ok((await guest('read',a.token)).error)
 assert.equal((await adm('vote',{round:nextVote.round,target:hostId})).votes,1)
 await adm('show')
 assert.equal((await adm('reply',{id:hostId,round:nextVote.round})).myReply,true)
 await adm('delete')
 console.log('OK: moderador em jogo, voto único, sorteio, resposta, espera, bloqueio e saída.')
 const tmp=await api('create',{code})
 assert.match(tmp.room,/^[0-9]{8}$/)
 assert.ok((await api('create',{code,number:'abc'})).error)
 ;({room,key}=await api('create',{code,title:'Sala de ensaio',number:'1234'}))
 assert.equal(room,'1234')
 assert.ok((await api('create',{code,number:'1234'})).error)
 const publicPage=await fetch(origin+'/s1234')
 assert.equal(publicPage.status,200)
 assert.match(await publicPage.text(),/routes.js/)
 const root={querySelector:()=>({})}
 const fake=vm.createContext({URL,location:new URL(publicURL),document:{getElementById:id=>id==='root'?root:{}},localStorage:{getItem:()=>null},setInterval:()=>{}})
 for(const f of ['config','qr','questions','routes','app'])vm.runInContext(readFileSync('docs/'+f+'.js','utf8'),fake)
 assert.equal(vm.runInContext('invite()',fake),publicURL)
 assert.match(root.innerHTML,/SALA 1234/)
 assert.equal(root.innerHTML.match(/<input/g).length,1)
 assert.match(root.innerHTML,/id="name"/)
 console.log('OK: /s1234, formulário só com nome, convite público sem segredo, criação automática e colisões.')
 assert.ok(room&&key)
 const names=await Promise.all(Array.from({length:90},(_,i)=>api('join',{key:null,name:'Pessoa '+i})))
 assert.ok(names.every(p=>p.token))
 assert.ok((await api('join',{key:null,name:'pessoa 1'})).error)
 assert.ok((await api('start',{key:names[0].token,card:'B01'})).error)
 await stop();await start()
 const all=(await api('read')).roster
 assert.equal(all.length,90)
 for(const p of all.filter(p=>Number(p.name.split(' ')[1])>=50))await api('group',{id:p.id})
 const target=all.find(p=>p.name==='Pessoa 0').id
 const {round}=await api('start',{card:'C06'})
 assert.ok(round)
 const votes=await Promise.all(names.map(p=>api('vote',{round,key:p.token,target})))
 assert.equal(votes.filter(v=>!v.error).length,40)
 assert.ok((await api('vote',{round,key:names[70].token,target})).error)
 assert.equal((await api('show')).top[0].n,40)
 const dual=await api('start',{card:'C06',compare:true})
 const vote=(i,j)=>api('vote',{round:dual.round,key:names[i].token,target:all.find(p=>p.name==='Pessoa '+j).id})
 await vote(2,0);await vote(52,1)
 assert.equal((await api('show')).top.length,2)
 const next=await api('start',{card:'A01'})
 assert.ok(next.round)
 assert.ok(!(await api('read',{key:names[3].token})).options.some(p=>p.id===target))
 assert.ok((await vote(4,3)).error)
 await api('lobby')
 const linkPair=(i,j)=>api('partner',{key:names[i].token,id:all.find(p=>p.name==='Pessoa '+j).id})
 await linkPair(0,1);await linkPair(1,0)
 const f=await api('start',{card:'F03'})
 assert.equal(f.phase,'vote')
 for(const i of [0,1])await api('vote',{round:f.round,key:names[i].token,target})
 assert.equal((await api('show')).top[0].n,1)
 await api('lobby');await api('lock')
 assert.ok((await api('join',{key:null,name:'Mais um'})).error)
 assert.ok((await api('delete')).deleted)
 assert.ok((await api('read')).error)
 assert.ok((await api('create',{code,number:'1234'})).error)
 const q=Function(readFileSync('docs/questions.js','utf8')+';return questions')()
 assert.equal(Object.keys(q).length,240)
 console.log('OK: 90 entradas, reinício, permissões, grupos, 40 votos válidos, repetição recusada, resultado, duplas, bloqueio, eliminação e 240 perguntas.')
}finally{if(server?.exitCode===null&&!server.killed)await stop();rmSync(dir,{recursive:true,force:true})}
