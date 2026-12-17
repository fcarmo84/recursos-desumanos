import {readFileSync as file} from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const read=path=>file(new URL(path,import.meta.url),'utf8')
const sql=read('instalar.sql')
const qs=JSON.parse(read('../docs/questions.js').split('=',2)[1])
const values=[...sql.matchAll(/\('([A-F]\d\d)',N'((?:[^']|'')*)'\)/g)]
assert.equal(values.length,240)
assert.deepEqual(Object.fromEntries(values.map(m=>[m[1],m[2].replaceAll("''","'")])),qs)
assert.equal(new Set(Object.values(qs)).size,240)
for(const ch of 'ABCDEF')assert.equal(values.filter(m=>m[1][0]===ch).length,40)
const vb=read('site/App_Code/SalaApi.vb')
assert.match(vb,/PerguntaSql As String = "SELECT p\.Texto FROM /)
assert.match(vb,/Dim texto=TextoDaCarta\(cn,tx,s.Carta\)/)
assert.doesNotMatch(vb,/cmd.CommandText=CatalogoSql & " AND p.Codigo=@c"/)
const base='https://jogos.p2025.pt'
for (const [page,host] of [['s1234#palco',true],['s1234',false],['t1234',false]]){
 const root={},msg={dataset:{}}
 const context=vm.createContext({
  location:new URL(base+'/'+page),URL,AbortSignal,setInterval:()=>{},
  document:{getElementById:id=>id==='root'?root:id==='msg'?msg:null},
  localStorage:{getItem:()=> 'sessao'},
  fetch:async (url,{body})=>({ok:true,json:async()=>JSON.parse(body).op==='catalog'?{questions:qs}:{phase:'result',card:'A40',prompt:'Texto alterado em SQL?',top:[],title:'Ensaio'}})
 })
 vm.runInContext(read('site/config.js')+';const questions={}',context)
 for(const f of ['qr','routes','app'])vm.runInContext(read('../docs/'+f+'.js'),context)
 await new Promise(resolve=>setImmediate(resolve))
 if(msg.textContent)throw Error(msg.textContent);assert.match(root.innerHTML,/Texto alterado em SQL/)
 assert.equal(root.innerHTML.includes('F40'),host)
 context.state={phase:'reading',card:'B08',mine:true,reader:'Filipe',prompt:qs.B08}
 vm.runInContext('render(state)',context)
 assert.ok(root.innerHTML.includes(qs.B08))
 assert.doesNotMatch(root.innerHTML,/id="count"|15 s para ler/)
 assert.match(root.innerHTML,/Já li/)
 context.state.mine=false
 vm.runInContext('render(state)',context)
 assert.ok(!root.innerHTML.includes(qs.B08))
 context.state.phase='vote'
 vm.runInContext('render(state)',context)
 assert.ok(root.innerHTML.includes(qs.B08))
 const result={phase:'result',title:'Sala',card:'B01',prompt:'Pergunta?',votes:6,validVotes:5,eligibleCount:8,top:[],podium:[{rank:1,label:'',name:'A & B',id:'abc',total:5,n:3}],replied:[]}
 context.state=result
 vm.runInContext('render(state)',context)
 assert.match(root.innerHTML,/A &amp; B/)
 assert.match(root.innerHTML,/60%/)
 assert.match(root.innerHTML,/1 abstenção · 2 sem resposta/)
 assert.equal(root.innerHTML.includes('reply:abc'),host)
 Object.assign(result,{speaker:'A & B',speakerId:'abc',myReply:page==='s1234'})
 vm.runInContext('render(state)',context)
 assert.match(root.innerHTML,/DIREITO DE RESPOSTA/)
 assert.equal(root.innerHTML.includes('finishReply:abc'),!page.startsWith('t'))
 if(!page.startsWith('t')){
  context.state={phase:'vote',who:'Filipe',title:'Encontro',card:'B01',count:3,options:[{name:'Ana',id:'aaa'}],roster:[],votes:0}
  vm.runInContext('render(state)',context)
  assert.match(root.innerHTML,/vote:aaa/)
  assert.equal(root.innerHTML.includes('id="dock"'),host)
  assert.equal(root.innerHTML.includes('Fechar e revelar'),host)
  context.state.options.push({id:'m',name:'Mota',self:true})
  vm.runInContext('render(state)',context)
  assert.ok(root.innerHTML.indexOf('Eu · Mota')<root.innerHTML.indexOf('vote:aaa'))
  assert.doesNotMatch(root.innerHTML,/id="filter"/)
  context.state.options.push(...Array.from({length:9},(_,i)=>({id:String(i),name:'Pessoa '+i})))
  vm.runInContext('render(state)',context)
  assert.match(root.innerHTML,/id="filter"/)
  assert.match(root.innerHTML,/Limpar pesquisa/)
  assert.equal(vm.runInContext("normalizeSearch('  JOÃO ')",context),'joao')
  context.state.phase='waiting'
  vm.runInContext('render(state)',context)
  assert.match(root.innerHTML,/próxima ronda/)
  assert.doesNotMatch(root.innerHTML,/vote:aaa/)
 }
 assert.equal(vm.runInContext('invite()',context),base+'/s1234')
}
console.log('OK: 240 perguntas únicas, seis baralhos, três interfaces, QR e prioridade do texto SQL com API simulada.')
