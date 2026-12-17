import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {initial,game} from './game.js'
for(const n of [6,10,90]){
 let now=0,s=initial('Encontro','host')
 function act(op,key='host',data={}){
  const copy=structuredClone(s)
  const r=game(copy,{op,key,round:s.round,...data},now,randomUUID)
  s=copy
  return r
 }
 const keys=Array.from({length:n},(_,i)=>act('join',null,{name:'P'+i}).token)
 const key=name=>keys[Number(name.slice(1))]
 const id=i=>s.people[i].id
 const cards=new Set(),readers=new Set()
 for(let i=0;i<40;i++){
  const seconds=['15','30','45','60'][i%4]
  const r=act('draw','host',{deck:'B',seconds})
  assert.equal(r.left,0)
  assert.equal(r.card,'');assert.equal(r.phase,'reading')
  const k=key(r.reader),q=act('read',k)
  assert(q.mine&&q.card.startsWith('B'))
  if(i%n===0)readers.clear()
  assert(!readers.has(r.reader));readers.add(r.reader)
  assert(!cards.has(q.card));cards.add(q.card)
  const other=keys.find(t=>t!==k)
  assert.equal(act('read',other).card,'')
  assert.throws(()=>act('pass',other))
  assert.throws(()=>act('extend',other))
  assert.throws(()=>act('vote',other,{target:id(0)}))
  now+=600000
  assert.equal(act('read',other).phase,'reading')
  assert.equal(act('read',other).card,'')
  assert.equal(act('read',k).card,q.card)
  assert.throws(()=>act('extend'))
  assert.throws(()=>act('show'))
  act('ready',i%2===0?k:'host')
  assert.equal(act('read',other).left,seconds*1000)
  assert.equal(act('extend').phase,'vote')
  assert.equal(act('read',k).options.length,n)
  act('vote',keys[1],{target:id(0)})
  now+=seconds*1000+15000
  assert.throws(()=>act('vote',keys[2],{target:id(0)}))
  assert.equal(act('read',k).phase,'result')
  assert.equal(act('read').top[0].name,'P0')
 }
 assert.throws(()=>act('draw','host',{deck:'B'}))
 let r=act('draw','host',{deck:'E'})
 const card=s.card
 for(let j=0;j<n;j++){
  const prev=r.reader;r=act('pass',key(prev))
  assert.notEqual(prev,r.reader);assert.equal(s.card,card)
 }
 assert.equal(r.phase,'reading')
 assert.equal(act('read').mine,true)
 assert.equal(act('read').card,card)
 assert.equal(act('read',keys[0]).card,'')
 assert.equal(act('ready').phase,'vote')
 assert.equal(act('skip').phase,'lobby')
 act('draw','host',{deck:'E'})
 assert.equal(act('skip').phase,'lobby')
 act('partner',keys[0],{id:id(1)})
 assert.throws(()=>act('draw','host',{deck:'F'}))
 act('partner',keys[1],{id:id(0)})
 act('draw','host',{deck:'F'});act('ready')
 assert.equal(act('read',keys[2]).options,null)
 assert.throws(()=>act('vote',keys[1],{target:id(2)}))
 for(const k of keys.slice(0,2))act('vote',k,{target:id(0)})
 now+=30000
 assert.equal(act('read',keys[0]).score,1)
 assert.equal(act('read',keys[1]).score,1)
 assert.equal(act('read',keys[2]).score,0)
 console.log('OK',n,'participantes, 40 rondas, leitura, tempos, votos, salto e dupla.')
}
{
 let now=1000,s=initial('Pódio','host')
 function act(op,key='host',data={}){
  const copy=structuredClone(s)
  const r=game(copy,{op,key,round:s.round,...data},now,randomUUID)
  s=copy
  return r
 }
 const keys=Array.from({length:10},(_,i)=>act('join',null,{name:'P'+i}).token)
 const id=i=>s.people[i].id
 const vote=(i,j)=>act('vote',keys[i],{target:j===null?'':id(j)})
 act('start','host',{card:'B01'})
 ;[1,0,0,0,1,2,3,null].forEach((j,i)=>vote(i,j))
 assert.deepEqual(act('read',keys[1]).podium,[])
 const r=act('show')
 assert.deepEqual(r.podium.map(p=>[p.rank,p.n,p.total]),[[1,3,7],[2,2,7],[3,1,7],[3,1,7]])
 assert.deepEqual([r.eligibleCount,r.validVotes,r.votes],[10,7,8])
 const reply=i=>act('reply','host',{id:id(i)})
 assert.throws(()=>reply(1))
 assert.throws(()=>act('reply',keys[0],{id:id(0)}))
 assert.equal(reply(0).left,30000)
 assert.equal(act('read',keys[0]).myReply,true)
 assert.throws(()=>act('finishReply',keys[1],{id:id(0)}))
 assert.throws(()=>act('draw'))
 assert.equal(act('finishReply',keys[0],{id:id(0)}).speaker,'')
 assert.throws(()=>reply(0))
 act('start','host',{card:'B02'})
 vote(0,1);vote(1,0);vote(2,0);vote(3,1);vote(4,3)
 assert.deepEqual(act('show').podium.map(x=>x.rank),[1,1,3])
 reply(0);assert.throws(()=>reply(1));now+=30000
 assert.equal(act('read').speaker,'')
 assert.equal(reply(1).speaker,'P1')
 act('finishReply','host',{id:id(1)})
 act('start','host',{card:'B03'});vote(0,null)
 assert.deepEqual(act('show').podium,[]);assert.throws(()=>reply(0))
 act('lobby');act('group','host',{id:id(9)})
 act('start','host',{card:'C06',compare:true});vote(9,1);vote(0,2);vote(1,2);vote(2,3)
 assert.deepEqual(act('show').podium.map(x=>[x.label,x.rank,x.total]),[['Equipa',1,3],['Equipa',2,3],['Acompanhantes',1,1]])
 assert.equal(s.people[3].wins,0)
 console.log('OK: pódios, empates, grupos, abstenções, permissões e fim da resposta.')
}
