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
  assert.equal(r.left,n>10?45000:15000)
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
  if(i%2===0){
   assert.equal(act('extend').left,r.left+15000)
   now+=r.left+15000
  }else act('ready',k)
  assert.equal(act('read',other).left,seconds*1000)
  assert.equal(act('extend').phase,'vote')
  assert.equal(act('read',k).options.length,n-1)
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
 assert.equal(r.phase,'vote');assert.equal(act('skip').phase,'lobby')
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
