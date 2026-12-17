export function initial(title,admin,hostName='',uuid){
 const name=String(hostName||'').trim().normalize('NFC').replace(/\s+/g,' ')
 if(hostName&&(!name||name.length>30))throw Error('Indica um nome até 30 caracteres.')
 const people=name?[{name,id:uuid(),secret:admin,group:'T',wins:0}]:[]
 return {title,admin,lock:false,phase:'lobby',card:'',people,top:[],totals:{},used:[],end:0}}
export function game(s,b,now,uuid){
 const fail=m=>{throw Error(m)}
 const clean=v=>String(v||'').trim().normalize('NFC').replace(/\s+/g,' ').slice(0,40)
 const host=b.key===s.admin,op=b.op
 const find=id=>s.people.find(p=>p.id===id)
 let me=s.people.find(p=>p.secret===b.key)
 s.duration??=30000
 const reading=()=>s.phase==='vote'&&s.auto&&now<s.end-s.duration
 const isOpen=()=>s.phase==='vote'&&!reading()&&now<s.end
 const choose=list=>list[parseInt(uuid().slice(0,8),16)%list.length]
 s.drawn??=[];s.readers??=[];s.skipped??=[]
 function drawReader(){
  const pool=s.people.filter(p=>!p.waiting&&!p.leaving&&!s.skipped.includes(p.id))
  if(!pool.length){s.reader=null;s.end=now+s.duration;return}
  let fresh=pool.filter(p=>!s.readers.includes(p.id))
  if(!fresh.length){s.readers=[...s.skipped];fresh=pool}
  s.reader=choose(fresh).id;s.readers.push(s.reader);s.end=now+s.duration+(s.large?45000:15000)
 }
 function nextRoster(){
  s.people=s.people.filter(p=>!p.leaving)
  for(const p of s.people)p.waiting=false
 }
 if(host&&['start','draw'].includes(op)&&s.phase!=='vote')nextRoster()
 const mate=p=>p&&p.partner&&find(p.partner)?.partner===p.id?find(p.partner):null
 const pairKey=p=>[p.id,p.partner].sort().join('-')
 const pairs=s.people.filter(p=>mate(p)&&p.id<p.partner)
 s.points??={}
 function valid(c){
  if(c==='F')return !!pairs.length
  const voter=c==='A'?'T':c==='C'?'C':'',target='AC'.includes(c)?'T':c==='D'?'C':''
  return s.people.some(p=>(!voter||p.group===voter)&&s.people.some(t=>t!==p&&(!target||target===t.group)&&(c==='E'||c==='B'||t.wins<2)))
 }
 const can=p=>p&&!p.waiting&&(s.card[0]!=='F'||mate(p))&&(!s.voters||p.group===s.voters)
 const eligible=p=>p&&!p.waiting&&(!s.targets||p.group===s.targets)&&(!'ACD'.includes(s.card[0])||p.wins<2)
 if(op==='join'&&!me){
  if(s.lock||host) fail('As entradas estão fechadas. Fala com a organização.')
  const name=clean(b.name)
  if(!name||name.length>30)fail('Escreve um nome até 30 caracteres.')
  if(s.people.some(p=>p.name.toLowerCase()===name.toLowerCase()))fail('Nome repetido. Acrescenta a inicial do apelido.')
  if(s.people.length>=150)fail('Sala cheia.')
  me={waiting:s.phase!=='lobby',id:uuid(),secret:uuid(),name,group:'T',wins:0}
  s.people.push(me)
 }
 if(!host&&!me)fail('Sessão inválida.')
 const expired=s.auto&&s.phase==='vote'&&now>=s.end&&op==='read'
 const talking=()=>s.phase==='result'&&s.speaker&&now<s.end
 if(['lock','group','remove'].includes(op)){
  if(!host)fail('Só o moderador pode gerir a sala.')
  if(op==='lock')s.lock=!s.lock
  else{
   const p=find(b.id)
   if(!p)fail('Participante inexistente.')
   if(op==='group'){
    if(s.phase!=='lobby'&&!p.waiting)fail('Muda o grupo na sala de espera.')
    p.group=p.group==='T'?'C':'T'
   }else{
    if(p===me)fail('O moderador não pode retirar-se.')
    if(s.phase==='lobby'||p.waiting)s.people=s.people.filter(q=>q!==p)
    else{
     p.leaving=true
     if(reading()&&p.id===s.reader)drawReader()
    }
   }
  }
 }else if(op==='reply'||op==='finishReply'){
  if(s.phase!=='result'||b.round!==s.round)fail('A ronda já mudou.')
  if(op==='reply'){
   if(!host||talking()||!s.podium?.some(x=>x.rank===1&&x.id===b.id)||s.replied.includes(b.id))fail('Direito de resposta indisponível.')
   s.speaker=b.id;s.replied.push(b.id);s.end=now+30000
  }else{
   if(!talking()||b.id!==s.speaker||(!host&&me.id!==s.speaker))fail('Resposta indisponível.')
   s.speaker=null;s.end=now
  }
 }else if(op==='partner'){
  if(!me||s.phase!=='lobby'||(b.id!==''&&(!find(b.id)||me.id===b.id)))fail('Par indisponível.')
  me.partner=b.id
 }else if(op==='pass'||op==='ready'){
  if(!reading()||b.round!==s.round||(!host&&me.id!==s.reader))fail('A leitura já mudou.')
  if(op==='pass'){s.skipped.push(s.reader);drawReader()}
  else s.end=now+s.duration
 }else if(op==='vote'){
  if(!isOpen()||b.round!==s.round||!can(me)||s.used.includes(me.id))fail('Voto indisponível.')
  if(typeof b.target!=='string'||b.target!==''&&(s.card[0]==='F'?![me.id,me.partner].includes(b.target):(b.target===me.id&&s.card[0]!=='B')||!eligible(find(b.target))))fail('Escolha inválida.')
  s.used.push(me.id)
  if(s.compare&&b.target){const scores=s.groups[me.group];scores[b.target]=(scores[b.target]||0)+1}
  if(b.target)s.totals[b.target]=(s.totals[b.target]||0)+1
 }else if(expired||!['join','read'].includes(op)){
  if(!host&&!expired)fail('Apenas o apresentador pode fazer isso.')
  if(talking())fail('Termina primeiro o direito de resposta.')
  if(op==='extend'&&s.phase==='vote'&&now<s.end&&b.round===s.round){
   if(!reading())s.duration+=15000
   s.end+=15000
  }else if(op==='lobby'||(op==='skip'&&s.phase==='vote'&&b.round===s.round&&(!s.auto||now<s.end))){nextRoster();s.phase='lobby';s.auto=false;s.reader=null;s.card='';s.used=[];s.totals={};s.top=[];s.podium=[];s.speaker=null;s.replied=[]}
  else if(expired||(op==='show'&&s.phase==='vote'&&!reading())){
   s.phase='result'
   if(s.card[0]==='F'){
    let hits=0
    for(const p of pairs)if(s.totals[p.id]===2||s.totals[p.partner]===2){
     const k=pairKey(p);s.points[k]=(s.points[k]||0)+1;hits++
    }
    s.top=[{name:'Duplas em sintonia',n:hits}]
   }else{
   const rank=(scores,label)=>{
    const counts=Object.values(scores),total=counts.reduce((a,b)=>a+b,0)
    return s.people.filter(p=>scores[p.id]).map(({id,name})=>{
     const n=scores[id]
     return {id,name,n,total,label,rank:1+counts.filter(v=>v>n).length}
    }).filter(x=>x.rank<=3).sort((a,b)=>a.rank-b.rank)
   }
   s.podium=s.compare?[...rank(s.groups.T,'Equipa'),...rank(s.groups.C,'Acompanhantes')]:rank(s.totals,'')
   const winners=s.podium.filter(x=>x.rank===1)
   s.top=winners.map(({name,n,label})=>({name:(label?label+' · ':'')+name,n}))
   for(const p of s.people)if(winners.some(w=>w.id===p.id)&&'ACD'.includes(s.card[0]))p.wins++
   }
  }else if(['start','draw'].includes(op)&&s.phase!=='vote'){
   s.duration=['15','30','45','60'].includes(b.seconds)?1000*Number(b.seconds):30000
   s.large=b.large===true||(b.large==null&&s.people.length>10);s.auto=op==='draw';s.skipped=[];s.reader=null
   if(s.auto){
    const deck=/^[A-F]$/.test(b.deck)?b.deck:'ABCD'
    const pool=[...deck].filter(valid).flatMap(c=>Array.from({length:40},(_,i)=>c+String(i+1).padStart(2,'0'))).filter(id=>!s.drawn.includes(id))
    if(!pool.length)fail('Sem cartas disponíveis. Revê os grupos ou muda de baralho.')
    b={...b,card:choose(pool),compare:false}
    drawReader()
   }
   if(typeof b.card!=='string'||!/^[A-F](0[1-9]|[1-3][0-9]|40)$/.test(b.card))fail('Carta inválida.')
   s.card=b.card;s.round=uuid();if(!s.drawn.includes(s.card))s.drawn.push(s.card);if(!s.auto)s.end=now+s.duration;s.used=[];s.totals={};s.top=[];s.podium=[];s.speaker=null;s.replied=[]
   const a=s.card[0]
   s.compare=a==='C'&&b.compare===true
   s.groups={T:{},C:{}}
   s.voters=s.compare?'':a==='A'?'T':a==='C'?'C':''
   s.targets='AC'.includes(a)?'T':a==='D'?'C':''
   s.phase='vote'
   if(a==='F'&&!pairs.length)fail('Formem uma dupla na sala de espera.')
   if(a!=='F'&&!s.people.some(p=>can(p)&&s.people.some(t=>eligible(t)&&p!==t)))fail('Revê os grupos. Faltam votantes ou candidatos.')
  }else fail('Ação indisponível nesta fase.')
 }
 const roster=host?s.people.map(p=>({name:p.name,id:p.id,group:p.group,self:p===me,waiting:!!p.waiting,leaving:!!p.leaving})):[]
 if(me?.waiting)return {phase:'waiting',title:s.title,who:me.name,count:s.people.length,left:0,token:op==='join'?me.secret:undefined}
 const partner=mate(me),duo=s.card[0]==='F'
 const members=me&&s.phase==='lobby'?s.people.filter(p=>p!==me).map(({name,id})=>({name,id})):null
 const options=me&&isOpen()&&can(me)&&!s.used.includes(me.id)?duo?[{id:me.id,name:'Eu'},{id:partner.id,name:'O meu par · '+partner.name}]:s.people.filter(p=>p!==me&&eligible(p)).map(({id,name})=>({id,name})):null
 if(options&&s.card[0]==='B')options.unshift({id:me.id,name:me.name,self:true})
 const privateRead=!!reading(),mine=privateRead&&me?.id===s.reader
 const results=s.phase==='result'&&!duo
 return {podium:results?s.podium||[]:[],replied:host&&results?s.replied||[]:[],
  speaker:talking()?find(s.speaker).name:'',speakerId:talking()?s.speaker:'',myReply:!!talking()&&me?.id===s.speaker,
  validVotes:results?Object.values(s.totals).reduce((a,b)=>a+b,0):0,eligibleCount:results?s.people.filter(can).length:0,
  large:!!s.large,members,chosen:me?.partner||'',paired:partner?.name,pairs:pairs.length,score:partner?s.points[pairKey(me)]||0:0,hit:!!(partner&&duo&&s.phase==='result'&&(s.totals[me.id]===2||s.totals[partner.id]===2)),auto:!!s.auto,reader:privateRead?find(s.reader)?.name:null,mine,compare:s.compare,title:s.title,lock:s.lock,phase:privateRead?'reading':s.phase,card:privateRead&&!mine?'':s.card,round:s.round,left:Math.max(0,s.end-now-(privateRead?s.duration:0)),top:s.top,roster,options,count:s.people.length,votes:s.used.length,voted:!!me&&s.used.includes(me.id),who:me?.name,group:me?.group,token:op==='join'?me?.secret:undefined}
}
