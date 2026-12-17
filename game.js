export function initial(title,admin){return {title,admin,lock:false,phase:'lobby',card:'',people:[],top:[],totals:{},used:[],end:0}}
export function game(s,b,now,uuid){
 const fail=m=>{throw Error(m)}
 const clean=v=>String(v||'').trim().normalize('NFC').replace(/\s+/g,' ').slice(0,40)
 const host=b.key===s.admin,op=b.op
 const find=id=>s.people.find(p=>p.id===id)
 let me=s.people.find(p=>p.secret===b.key)
 const isOpen=()=>s.phase==='vote'&&now<s.end
 const can=p=>p&&(!s.voters||p.group===s.voters)
 const eligible=p=>p&&(!s.targets||p.group===s.targets)&&(!(s.card[0]<'E')||p.wins<2)
 if(op==='join'&&!me){
  if(s.lock||s.phase!=='lobby') fail('As entradas estão fechadas. Fala com a organização.')
  const name=clean(b.name)
  if(!name||name.length>30)fail('Escreve um nome até 30 caracteres.')
  if(s.people.some(p=>p.name.toLowerCase()===name.toLowerCase()))fail('Nome repetido. Acrescenta a inicial do apelido.')
  if(s.people.length>=150)fail('Sala cheia.')
  me={id:uuid(),secret:uuid(),name,group:'T',wins:0}
  s.people.push(me)
 }
 if(!host&&!me)fail('Sessão inválida.')
 if(op==='vote'){
  if(!isOpen()||b.round!==s.round||!can(me)||s.used.includes(me.id))fail('Voto indisponível.')
  if(typeof b.target!=='string'||b.target!==''&&(b.target===me.id||!eligible(find(b.target))))fail('Escolha inválida.')
  s.used.push(me.id)
  if(s.compare&&b.target){const scores=s.groups[me.group];scores[b.target]=(scores[b.target]||0)+1}
  if(b.target)s.totals[b.target]=(s.totals[b.target]||0)+1
 }else if(!['join','read'].includes(op)){
  if(!host)fail('Apenas o apresentador pode fazer isso.')
  if(op==='lobby'){s.phase='lobby';s.card='';s.used=[];s.totals={};s.top=[]}
  else if(op==='show'&&s.phase==='vote'){
   s.phase='result'
   const best=(scores,label)=>{
    const n=Math.max(0,...Object.values(scores))
    return s.people.filter(p=>n&&scores[p.id]===n).map(p=>({name:label+p.name,n,id:p.id}))
   }
   const winners=s.compare?[...best(s.groups.T,'Equipa · '),...best(s.groups.C,'Acompanhantes · ')]:best(s.totals,'')
   s.top=winners.map(({name,n})=>({name,n}))
   for(const p of s.people)if(winners.some(w=>w.id===p.id)&&s.card[0]<'E')p.wins++
  }else if(op==='start'&&s.phase!=='vote'){
   if(typeof b.card!=='string'||!/^[A-F](0[1-9]|[1-3][0-9]|40)$/.test(b.card))fail('Carta inválida.')
   s.card=b.card;s.round=uuid();s.end=now+30000;s.used=[];s.totals={};s.top=[]
   const a=s.card[0]
   s.compare=a==='C'&&b.compare===true
   s.groups={T:{},C:{}}
   s.voters=s.compare?'':a==='A'?'T':a==='C'?'C':''
   s.targets='AC'.includes(a)?'T':a==='D'?'C':''
   s.phase=a==='F'?'pair':'vote'
   if(s.phase==='vote'&&!s.people.some(p=>can(p)&&s.people.some(t=>eligible(t)&&p!==t)))fail('Revê os grupos. Faltam votantes ou candidatos.')
  }else if(s.phase==='lobby'&&op==='lock')s.lock=!s.lock
  else if(s.phase==='lobby'&&op==='remove')s.people=s.people.filter(p=>p.id!==b.id)
  else if(s.phase==='lobby'&&op==='group'&&find(b.id)){let p=find(b.id);p.group=p.group==='T'?'C':'T'}
  else fail('Ação indisponível nesta fase.')
 }
 const roster=host&&s.phase==='lobby'?s.people.map(({name,id,group})=>({name,id,group})):[]
 const options=me&&isOpen()&&can(me)&&!s.used.includes(me.id)?s.people.filter(p=>p!==me&&eligible(p)).map(({id,name})=>({id,name})):null
 return {compare:s.compare,title:s.title,lock:s.lock,phase:s.phase,card:s.card,round:s.round,left:Math.max(0,s.end-now),top:s.top,roster,options,count:s.people.length,votes:s.used.length,voted:!!me&&s.used.includes(me.id),who:me?.name,group:me?.group,token:op==='join'?me?.secret:undefined}
}
