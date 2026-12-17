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
 assert.equal(vm.runInContext('invite()',context),base+'/s1234')
}
console.log('OK: 240 perguntas únicas, seis baralhos, três interfaces, QR e prioridade do texto SQL com API simulada.')
