const $=id=>document.getElementById(id),root=$('root'),msg=$('msg')
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const {room,base,link}=roomRoute(location.href)
const iis=typeof PLESK!=='undefined'&&PLESK
const display=iis&&/^\/t[0-9]{4,10}\/?$/.test(location.pathname)
const admin=location.hash==='#palco'||location.hash.startsWith('#host=')
const bucket='rd:'+room+(display?':display':admin?':admin':':person')
let key=localStorage.getItem(bucket),busy=false,last='',deadline=0,selected='B01',screen,compare=false
if(display&&location.hash.startsWith('#view=')){
 key=location.hash.slice(6);localStorage.setItem(bucket,key);history.replaceState(null,'',location.pathname)
}
if(!display&&location.hash.startsWith('#host=')){
 key=location.hash.slice(6);localStorage.setItem(bucket,key);history.replaceState(null,'',invite()+'#palco')
}
const rules={A:'No trabalho · Equipa vota na equipa',B:'À mesa · Todos votam em todos',C:'Lá em casa · Acompanhantes votam na equipa',D:'Convidados · Todos votam nos acompanhantes',E:'Brinde final · Todos votam em todos',F:'A dois · Eu ou o meu par'}
const button=(txt,act,cls='')=>'<button class="'+cls+'" data-act="'+act+'">'+esc(txt)+'</button>'
function invite(){return link(room)}
function qr(str){
 const q=new QRCode(0,0);q.addData(str);q.make()
 const n=q.getModuleCount();let path=''
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))path+='M'+x+' '+y+'h1v1h-1z'
 return '<svg aria-label="QR para entrar na sala" viewBox="-4 -4 '+(n+8)+' '+(n+8)+'" shape-rendering="crispEdges"><rect x="-4" y="-4" width="100%" height="100%" fill="white"/><path d="'+path+'"/></svg>'
}
function manage(s){
 const rows=(s.roster||[]).map(p=>{
  const label=p.group==='T'?'Equipa':'Acompanhante'
  return '<div class="row name"><b>'+esc(p.name)+(p.self?' · Tu':'')+(p.waiting?' · Em espera':'')+'</b>'+
   (p.leaving?'<small>Sai na próxima ronda</small>':((s.phase==='lobby'||p.waiting)?button(label,'group:'+p.id):'<small>'+label+'</small>')+
   (p.self?'':button('Retirar','remove:'+p.id,'alt')))+'</div>'
 }).join('')
 return '<details id="settings"><summary>Participantes e gestão · '+s.count+'</summary>'+
 button(s.lock?'Permitir novas entradas':'Bloquear novas entradas','lock','alt')+
 (s.phase==='lobby'?'<p>Toca no grupo para o mudar.</p>':'<p>Novas entradas e saídas aplicam-se na próxima ronda.</p>'+button('Partilhar convite','share','alt'))+rows+
 (s.phase==='lobby'?button('Guardar acesso privado','backup','alt')+button('Eliminar sala e dados','delete','alt'):'')+'</details>'
}
function controls(s,actions){
 if(!admin)return ''
 return '<details id="dock" '+($('dock')?.open===false?'':'open')+'><summary>Moderador'+(s.who?' · '+esc(s.who):'')+' · '+peopleText(s.count)+'</summary><div class="panel"><div class="actions">'+actions+'</div>'+manage(s)+'</div></details><div class="reserve"></div>'
}
const peopleText=n=>n+(n===1?' participante':' participantes')
const normalizeSearch=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()
function filterNames(value){
 const query=normalizeSearch(value)
 let found=0
 root.querySelectorAll('.vote button').forEach(el=>{
  el.hidden=!normalizeSearch(el.textContent).includes(query)
  if(!el.hidden)found++
 })
 $('emptyList').hidden=found>0
 $('resetSearch').hidden=!value
}
function choices(s){
 const duo=s.card[0]==='F'
 const opts=[...s.options]
 if(!duo)opts.sort((a,b)=>Number(!!b.self)-Number(!!a.self)||a.name.localeCompare(b.name,'pt'))
 let html='<div id="choices">'
 if(duo)html+='<p>Quem dos dois? Escolhe sem mostrar ao teu par.</p>'
 if(opts.length>10)html+='<input type="search" autocomplete="off" placeholder="Procurar nome" aria-label="Procurar nome" id="filter"><p id="emptyList" hidden>Nenhum nome encontrado.</p><div id="resetSearch" hidden>'+button('Limpar pesquisa e ver todos','clearSearch','alt')+'</div>'
 if(!opts.length)html+='<p>Não há candidatos disponíveis nesta ronda.</p>'
 const pass=button('Passar','vote:','alt')
 if(opts.length>10)html+=pass
 html+='<div class="vote">'+opts.map(p=>button(p.self?'Eu · '+p.name:p.name,'vote:'+p.id)).join('')+'</div>'
 return html+(opts.length<=10?pass:'')+'</div>'
}
function mount(html){
 const open=$('settings')?.open, scroll=$('settings')?.parentElement?.scrollTop||0
 const filter=$('filter'),value=filter?.value,focused=filter&&document.activeElement===filter
 root.innerHTML=html
 if(open&&$('settings')){$('settings').open=true;$('settings').parentElement.scrollTop=scroll}
 if($('filter')){
  $('filter').oninput=e=>filterNames(e.target.value)
  if(value){$('filter').value=value;$('filter').oninput({target:$('filter')})}
  if(focused)$('filter').focus({preventScroll:true})
 }
}
function landing(){
 root.innerHTML='<section id="hero"><label>RECURSOS DESUMANOS &nbsp; / &nbsp; '+(room?'SALA '+esc(room):'ORGANIZAÇÃO')+'</label><h1>'+(room?'Como te chamas?':'Quem é que foi?')+'</h1><form>'+(room?
 '<p>Usa o primeiro nome. Os outros participantes vão vê-lo nas votações. Podes sempre passar.</p><input id="name" maxlength="30" placeholder="O teu nome" autocomplete="given-name" required><button>Entrar na sala →</button>':
 '<p>Seis baralhos e uma sala para todos.</p><label>Nome do encontro<input id="title" maxlength="60" placeholder="Almoço ou jantar" required></label><label>Número de sala (opcional)<input id="number" inputmode="numeric" pattern="[0-9]{4,10}" maxlength="10" placeholder="Automático · 8 algarismos"></label><label>Código privado de criação<input type="password" id="code" required></label><label class="joinHost"><input type="checkbox" id="play"> Também quero participar</label><input id="hostName" placeholder="O meu nome" aria-label="O meu nome" maxlength="30" autocomplete="given-name" hidden><button>Criar sala e gerar QR →</button>')+'</form></section>'
 if(!room)$('play').onchange=e=>{$('hostName').hidden=!e.target.checked;$('hostName').required=e.target.checked;if(e.target.checked)$('hostName').focus()}
 root.querySelector('form').onsubmit=e=>{e.preventDefault();room?send('join',{name:$('name').value}):send('create',{hostName:$('play').checked?$('hostName').value:'',title:$('title').value,code:$('code').value,number:$('number').value})}
}
async function send(op,extra={}){
 if(display)op='project'
 if(busy){if(op!=='read')msg.textContent='A atualizar. Repete a ação dentro de um instante.';return}
 busy=true
 try{
  if(!API&&location.hostname.endsWith('github.io'))throw Error('Falta configurar o endereço do serviço em config.js.')
  const r=await fetch(API||'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,key,room,...extra}),signal:AbortSignal.timeout(10000)})
  if(!r.ok)throw Error('Não foi possível contactar a sala.')
  const s=await r.json()
  if(s.error){if(s.error==='Sessão inválida.'&&!admin&&!display){localStorage.removeItem(bucket);key=null;landing()}throw Error(s.error)}
  if(s.deleted){localStorage.removeItem(bucket);location.replace(base);return}
  if(op==='create'){location.assign(link(s.room)+'#host='+s.key);return}
  if(s.token){key=s.token;localStorage.setItem(bucket,key);delete s.token}
  if(op!=='read'||msg.dataset.net==='1'){msg.innerText='';msg.dataset.net='0'}
  deadline=Date.now()+s.left;screen=s
  const hash=JSON.stringify({...s,left:0,votes:0})
  if(last!==hash){render(s);last=hash}
  tick()
 }catch(e){msg.textContent=e.message;msg.dataset.net=op==='read'?'1':'0'}
 finally{busy=false}
}
let deck=localStorage.getItem('rd:deck:'+room)||'B'
let seconds=localStorage.getItem('rd:seconds:'+room)||'30'
let pace=localStorage.getItem('rd:pace:'+room)||'auto'
function pick(){
 const timing='<label>LEITURA<select id="pace">'+[['auto','Automática · '+(screen.count>10?'45':'15')+' s'],['long','Levantar e ler para todos · 45 s'],['short','Leitura rápida · 15 s']].map(([v,t])=>'<option value="'+v+'" '+(v===pace?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'
 const decks={ABCD:'Misturar A a D',A:'A · No trabalho',B:'B · À mesa · Todos juntos',C:'C · Lá em casa',D:'D · Convidados',E:'E · Brinde final',F:'F · A dois'}
 const voting='<label>TEMPO DE RESPOSTA<select id="seconds">'+['15','30','45','60'].map(v=>'<option value="'+v+'" '+(v===seconds?'selected':'')+'>'+v+' segundos</option>').join('')+'</select></label>'
 const draw='<section class="draw"><label>SEMIAUTOMÁTICO<select id="deck">'+Object.entries(decks).map(([v,t])=>'<option value="'+v+'" '+(v===deck?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'+timing+voting+button('Próxima ronda →','draw')+'<small>Uma pessoa lê para toda a sala. Todos veem a mesma pergunta no telemóvel.</small></section>'
 return draw+'<details id="manual"><summary>Escolha manual</summary><label>ESCOLHER CARTA<select id="pick">'+Object.entries(questions).map(([id,t])=>'<option value="'+esc(id)+'" '+(id===selected?'selected':'')+'>'+esc(id)+' · '+esc(t)+'</option>').join('')+'</select></label><p id="preview"></p><label id="compareBox" hidden><input style="width:auto;display:inline" type="checkbox" id="compare"> Comparar equipa e acompanhantes</label>'+button('Lançar pergunta','start')+'</details>'
}
function results(s){
 if(s.card[0]==='F'||!s.podium)return '<h2>'+(s.top.map(t=>esc(t.name)+' · '+t.n).join('<br>')||'Sem votos')+'</h2>'
 const number=(n,one,many)=>n+' '+(n===1?one:many)
 let html='<section class="podium"><label>PÓDIO DA RONDA</label>'
 for(const group of s.compare?['Equipa','Acompanhantes']:['']){
  if(group)html+='<h2>'+group+'</h2>'
  const rows=s.podium.filter(x=>x.label===group)
  if(!rows.length)html+='<p>Sem votos válidos.</p>'
  for(const x of rows){
   const pct=Math.round(100*x.n/x.total)
   html+='<div class="place p'+x.rank+'"><b>'+['','🥇','🥈','🥉'][x.rank]+' '+esc(x.name)+'</b><div>'+number(x.n,'voto','votos')+' · '+pct+'%</div><meter min="0" max="'+x.total+'" value="'+x.n+'" aria-label="Percentagem de votos">'+pct+'%</meter></div>'
  }
 }
 const passes=s.votes-s.validVotes
 html+='<small>'+number(s.validVotes,'voto válido','votos válidos')+' · '+number(passes,'abstenção','abstenções')+' · '+(s.eligibleCount-s.votes)+' sem resposta</small></section>'
 if(admin){
  const winners=new Map(s.podium.filter(x=>x.rank===1).map(x=>[x.id,x.name]))
  for(const [id,name] of winners)if(!s.replied.includes(id))html+=button('Dar direito de resposta · '+name,'reply:'+id)
 }
 return html
}
function render(s){
 const name=esc(s.title),c=s.card
 if(s.phase==='waiting'){
  mount('<small>'+name+' · '+peopleText(s.count)+'</small><h1>Olá, '+esc(s.who)+'!</h1><p>Já estás na sala. Vais jogar a partir da próxima ronda.</p><p>Podes manter esta página aberta.</p>');return
 }
 if(s.speaker){
  let html='<section class="reading"><label>DIREITO DE RESPOSTA</label><h1><span>'+esc(s.speaker)+'</span></h1><h2>'+esc(s.prompt||questions[c])+'</h2>'
  html+='<p>'+(s.myReply?'Tens a palavra. Podes contar a tua versão ou passar.':'Vamos ouvir a sua versão!')+'</p><div id="count" role="timer"></div></section>'
  if(s.myReply)html+=button('Passar ou terminar','finishReply:'+s.speakerId)
  mount(html+controls(s,s.myReply?'':button('Terminar resposta','finishReply:'+s.speakerId)));return
 }
 if(s.phase==='reading'){
  let card='<small>'+name+' · SORTEIO</small><section class="reading"><label>'+(s.mine?'É A TUA VEZ DE LER':'VAI LER A PERGUNTA')+'</label><h1><span>'+esc(s.reader)+'</span></h1>'
  if(s.large)card+=s.mine?'<p>Levanta-te, se puderes, e lê em voz alta para toda a sala.</p>':'<p>Vamos ouvir a pergunta. Todas as mesas jogam juntas.</p>'
  card+=s.mine?'<h2>'+esc(s.prompt||questions[c])+'</h2>':'<p>A pergunta aparece para todos quando abrir a votação.</p>'
  card+='<div id="count" role="timer"></div></section>'
  if(s.mine)card+=button('Já li · Abrir votação','ready')+button('Passar a vez','pass','alt')
  mount(card+controls(s,(s.mine?'':button('Abrir votação','ready')+button('Trocar leitor','pass','alt'))+button('+15 s para ler','extend','alt')+button('Saltar pergunta','skip','alt')));return
 }
 if(display){
  const info='<small>'+name+' · Sala '+esc(room)+' · '+peopleText(s.count)+'</small>'
  root.innerHTML=info+(s.phase==='lobby'?'<div class="ticket"><h2>Entra no jogo</h2>'+qr(invite())+'<b>'+esc(invite())+'</b></div>':
    '<label>'+c+' · '+(s.compare?'Duas perspetivas':rules[c[0]])+'</label><h1>'+esc(s.prompt||questions[c])+'</h1>'+
    (s.phase==='vote'?'<div id="count"></div>':results(s)))
  return
 }
 let html='<small class="hide">'+name+' &nbsp; / &nbsp; '+peopleText(s.count)+''+(admin?' · Moderador'+(s.who?' · '+esc(s.who):''):' · '+esc(s.who)+' · '+(s.group==='T'?'Equipa':'Acompanhante'))+'</small>'
 if(s.phase==='lobby'){
  const duoBlock=s.who?'<details id="duo"><summary>'+(s.paired?'Dupla com '+esc(s.paired):'Formar dupla · opcional')+'</summary><p>Para jogar «A dois», escolham o nome um do outro.</p><select aria-label="O meu par" id="partner"><option value="">Sem par</option>'+(s.members||[]).sort((a,b)=>a.name.localeCompare(b.name,'pt')).map(p=>'<option value="'+esc(p.id)+'" '+(p.id===s.chosen?'selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select><p>'+(s.paired?'Dupla confirmada.':s.chosen?'Falta a outra pessoa escolher o teu nome.':'')+'</p></details>':''
  if(!admin)html+='<h1>Já estás na sala!</h1><p>A pergunta aparece aqui quando o jogo começar.</p>'+duoBlock
  else html+='<div class="split"><div class="hide"><h1>Sala de espera</h1>'+button('Partilhar convite','share')+button('Copiar ligação','copy','alt')+'<p>'+peopleText(s.count)+' · '+s.pairs+(s.pairs===1?' dupla':' duplas')+'</p>'+duoBlock+pick()+manage(s)+'</div>'+
   '<div class="ticket"><strong>RECURSOS<br>DESUMANOS</strong><h2>'+name+'</h2><b>Sala '+esc(room)+'</b>'+qr(invite())+'Lê o QR e escreve o teu nome.<small>'+esc(invite())+'</small>'+'</div></div>'
 }else{
  html+='<label>'+c+' / '+(s.compare?'Lá em casa · Os dois grupos votam na equipa':rules[c[0]])+'</label><h1>'+esc(s.prompt||questions[c])+'</h1>'
  if(s.phase==='vote'){
   html+='<div id="count"></div>'
   if(admin&&!s.who)html+='<p>A acompanhar a votação.</p>'
   else if(c[0]==='F'&&!s.paired)html+='<p>Esta ronda é para duplas. Podes formar uma na sala de espera.</p>'
   else if(s.options)html+=choices(s)
   else html+='<p>'+(s.voted?'Resposta registada.':'Aguarda a revelação.')+'</p>'
  }
  if(s.phase==='vote')html+=controls(s,button('Fechar e revelar','show')+button('+15 s','extend','alt')+button('Saltar pergunta','skip','alt'))
  if(s.phase==='result')html+=results(s)
  if(s.phase==='result'&&c[0]==='F'&&s.paired)html+='<h2>'+(s.hit?'Em sintonia! +1 ponto':'Sem ponto desta vez.')+'</h2><p>Dupla com '+esc(s.paired)+' · Total de pontos da dupla · '+s.score+'</p>'
  if(admin&&s.phase!=='vote')html+=pick()+controls(s,button('Voltar à sala de espera','lobby','alt'))
 }
 const manual=$('manual')?.open
 const duo=$('duo')?.open
 mount(html)
 if(duo&&$('duo'))$('duo').open=true
 if($('partner'))$('partner').onchange=e=>send('partner',{id:e.target.value})
 if($('seconds'))$('seconds').onchange=e=>{seconds=e.target.value;localStorage.setItem('rd:seconds:'+room,seconds)}
 if($('pace'))$('pace').onchange=e=>{pace=e.target.value;localStorage.setItem('rd:pace:'+room,pace)}
 if($('deck'))$('deck').onchange=e=>{deck=e.target.value;localStorage.setItem('rd:deck:'+room,deck)}
 if(manual&&$('manual'))$('manual').open=true
 if($('pick')){$('compare').checked=compare;$('compare').onchange=e=>compare=e.target.checked;const show=()=>{selected=$('pick').value;$('compareBox').hidden=selected[0]!=='C';$('preview').textContent=rules[selected[0]]+' — '+questions[selected]};$('pick').onchange=show;show()}
}
function tick(){
 if(!$('count'))return
 let n=Math.max(0,Math.ceil((deadline-Date.now())/1000))
 $('count').textContent=(n?n+' s':'Tempo esgotado')+(screen.speaker?' · Direito de resposta':screen.phase==='reading'?' · Leitura':' · '+screen.votes+(screen.votes===1?' resposta':' respostas'))
 if($('choices'))$('choices').hidden=!n
}
root.onclick=async e=>{
 const act=e.target.dataset.act;if(!act)return
 const [op,id]=act.split(':')
 if(op==='clearSearch'){$('filter').value='';filterNames('');$('filter').blur();return}
 if(op==='share'){
  if(navigator.share){try{await navigator.share({title:'Recursos Desumanos',url:invite()})}catch(err){if(err.name!=='AbortError')prompt('Copia esta ligação',invite())}}
  else prompt('Copia esta ligação',invite())
  return
 }
 if(op==='copy'||op==='backup'){
  const str=invite()+(op==='backup'?'#host='+key:'')
  if(op==='backup'&&!confirm('Este acesso controla a sala. Guarda-o em privado e nunca o partilhes com os convidados.'))return
  try{await navigator.clipboard.writeText(str);msg.textContent='Ligação copiada.'}catch{prompt('Copia esta ligação',str)}
  return
 }
 if(['delete','remove'].includes(op)&&!confirm(op==='delete'?'Eliminar definitivamente a sala e os dados?':'Retirar esta pessoa?'))return
 if(op==='skip'&&!confirm('Descartar esta pergunta e os votos e voltar à sala de espera?'))return
 send(op,{id,deck,seconds,large:pace==='auto'?undefined:pace==='long',target:id,card:selected,compare,round:screen?.round})
}
async function boot(){
 if(iis&&admin){
  try{
   const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'catalog'})})
   const data=await r.json()
   if(!data.questions||!Object.keys(data.questions).length)throw Error(data.error||'Nenhuma pergunta ativa.')
   Object.assign(questions,data.questions)
   selected=questions.B01?'B01':Object.keys(questions)[0]
  }catch(e){msg.textContent='Catálogo SQL indisponível. '+e.message;return}
 }
 if(display&&!key)msg.textContent='Abre a ligação do projetor fornecida pelo apresentador.'
else if(!room||!key)landing();else send('read')
let lastPoll=Date.now()
setInterval(()=>{
 const now=Date.now()
 if(!room||!key||document.hidden||busy)return
 const boundary=(screen?.speaker||screen?.auto&&['reading','vote'].includes(screen.phase))&&now>=deadline
 if(now-lastPoll>=(boundary?250:2100)){lastPoll=now;send('read')}
},250)
document.addEventListener?.('visibilitychange',()=>{if(!document.hidden&&room&&key&&!busy)send('read')})
setInterval(tick,250)
}
boot()
