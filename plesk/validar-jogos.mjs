import assert from 'node:assert/strict'
import vm from 'node:vm'
import fs from 'node:fs'
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8')
const sql=read('jogos.sql'),vb=read('site/App_Code/SalaApi.vb')
const q=Object.fromEntries([...sql.matchAll(/\('([G-X]\d\d)',N'((?:[^']|'')*)'\)/g)].map(m=>[m[1],m[2].replaceAll("''","'")]))
const rd=JSON.parse(read('../docs/questions.js').split('=',2)[1])
assert.equal(Object.keys(q).length,420)
assert.equal(new Set(Object.values({...rd,...q})).size,660)
assert(Object.values(q).every(t=>t.endsWith('?')&&t.length<=400))
assert(!/\b(?:drop|delete|update|truncate|alter)\b/i.test(sql))
const modes={rd:'ABCDEF',amigos:'MNOP',adultos:'GHIJKL',dois:'QRST',familia:'UVWX'}
const run=(ctx,src)=>vm.runInContext(src,ctx)
async function setup(game,route){
 const root={querySelectorAll:()=>[],querySelector:()=>({})},msg={dataset:{}},play={},ageLine={},adult={}
 const elements={root,msg,play,ageLine,adult,brand:{}}
 const catalog=Object.fromEntries(Object.entries({...rd,...q}).filter(([id])=>modes[game].includes(id[0])))
 const ctx=vm.createContext({location:new URL('https://jogos.p2025.pt/'+route),URL,AbortSignal,setInterval:()=>{},
  document:{getElementById:id=>elements[id]||null,body:{dataset:{}}},
  localStorage:{getItem:k=>route.includes('#palco')&&k.endsWith(':admin')?'token':null},
  fetch:async(url,{body})=>({ok:true,json:async()=>{
   const request=JSON.parse(body)
   if(request.op==='catalog'){assert.equal(request.key,'token');assert.equal(request.room,'1234');return {game,questions:catalog}}
   if(request.op==='info')return {game}
   return {game,phase:'lobby',title:'Teste',count:2,pairs:0,roster:[],members:[],who:'Ana',left:0}
  }})})
 run(ctx,read('site/config.js')+';const questions={}')
 for(const f of ['qr','routes','app'])run(ctx,read('../docs/'+f+'.js'))
 await new Promise(resolve=>setImmediate(resolve))
 if(msg.textContent)throw Error(msg.textContent)
 return {ctx,root,ageLine,adult,catalog}
}
const home=await setup('rd','admin')
assert.equal(home.root.innerHTML.match(/class="tile"/g).length,5)
for(const [game,codes] of Object.entries(modes)){
 assert(vb.includes('Case "'+game+'"\n                Return "'+codes+'"'))
 const entry=await setup(game,'s1234')
 assert.equal(entry.adult.required,game==='adultos')
 const {ctx,root,catalog}=await setup(game,'s1234#palco')
 assert.equal(run(ctx,'mode'),game)
 assert.equal(run(ctx,'modes[mode][1]'),codes)
 assert.equal(Object.keys(catalog).length,['rd','adultos'].includes(game)?240:60)
 for(const id of Object.keys({...rd,...q}))assert.equal(root.innerHTML.includes('value="'+id+'"'),codes.includes(id[0]),id)
 for(const code of codes){
  const card=code+'01',pairedMode='FQRST'.includes(code)
  assert.equal(Object.keys(catalog).filter(k=>k[0]===code).length,code<='L'?40:15)
  ctx.mock={phase:'vote',who:'Ana',game,title:'Sala',card,pairedMode,paired:'Rui',confess:code==='L',prompt:catalog[card],options:[{name:'Ana',id:'a'}],count:2,roster:[],votes:0}
  run(ctx,'render(mock)')
  assert(root.innerHTML.includes(catalog[card]))
  if(code==='L')assert(root.innerHTML.includes('Acreditas'))
  if(pairedMode)assert(root.innerHTML.includes('Quem dos dois'))
 }
 if(game==='adultos'){
  Object.assign(ctx.mock,{jury:true,canJudge:true,defendant:'Rui'})
  run(ctx,'render(mock)')
  assert(root.innerHTML.includes('juryVote:sim')&&root.innerHTML.includes('juryVote:nao'))
 }
 console.log(game,Object.keys(catalog).length,'OK')
}
