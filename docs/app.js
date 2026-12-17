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
function landing(){
 root.innerHTML='<section id="hero"><label>JANTAR DE EMPRESA &nbsp; / &nbsp; '+(room?'SALA '+esc(room):'ORGANIZAÇÃO')+'</label><h1>'+(room?'Como te chamas?':'Quem é que foi?')+'</h1><form>'+(room?
 '<p>Usa o primeiro nome. Os outros participantes vão vê-lo nas votações. Podes sempre passar.</p><input id="name" maxlength="30" placeholder="O teu nome" autocomplete="given-name" required><button>Entrar na sala →</button>':
 '<p>Seis baralhos e uma sala para o jantar inteiro.</p><label>Nome do jantar<input id="title" maxlength="60" placeholder="Jantar da equipa" required></label><label>Número de sala (opcional)<input id="number" inputmode="numeric" pattern="[0-9]{4,10}" maxlength="10" placeholder="Automático · 8 algarismos"></label><label>Código privado de criação<input type="password" id="code" required></label><button>Criar sala e gerar QR →</button>')+'</form></section>'
 root.querySelector('form').onsubmit=e=>{e.preventDefault();room?send('join',{name:$('name').value}):send('create',{title:$('title').value,code:$('code').value,number:$('number').value})}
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
function pick(){
 return '<label>ESCOLHER CARTA<select id="pick">'+Object.entries(questions).map(([id,t])=>'<option value="'+esc(id)+'" '+(id===selected?'selected':'')+'>'+esc(id)+' · '+esc(t)+'</option>').join('')+'</select></label><p id="preview"></p><label id="compareBox" hidden><input style="width:auto;display:inline" type="checkbox" id="compare"> Comparar equipa e acompanhantes</label>'+button('Lançar pergunta','start')
}
function render(s){
 const name=esc(s.title),c=s.card
 if(display){
  const info='<small>'+name+' · Sala '+esc(room)+' · '+s.count+' participantes</small>'
  root.innerHTML=info+(s.phase==='lobby'?'<div class="ticket"><h2>Entra no jogo</h2>'+qr(invite())+'<b>'+esc(invite())+'</b></div>':
    '<label>'+c+' · '+(s.compare?'Duas perspetivas':rules[c[0]])+'</label><h1>'+esc(s.prompt||questions[c])+'</h1>'+
    (s.phase==='vote'?'<div id="count"></div>':s.phase==='pair'?'<h2>EU ou O MEU PAR?</h2>':'<h1><span>'+(s.top.map(t=>esc(t.name)+' · '+t.n).join('<br>')||'Sem votos')+'</span></h1>'))
  return
 }
 let html='<small class="hide">'+name+' &nbsp; / &nbsp; '+s.count+' participantes'+(admin?'':' · '+esc(s.who)+' · '+(s.group==='T'?'Equipa':'Acompanhante'))+'</small>'
 if(s.phase==='lobby'){
  if(!admin)html+='<h1>Já estás na sala!</h1><p>A pergunta aparece aqui quando o jogo começar. Se o grupo estiver errado, avisa a organização.</p>'
  else html+='<div class="split"><div class="hide"><h1>Sala de espera</h1>'+pick()+(iis?button('Abrir projetor','display','alt')+button('Copiar ligação do projetor','viewer','alt'):'')+button(s.lock?'Reabrir entradas':'Fechar entradas','lock','alt')+
   '<details id="settings"><summary>Participantes e gestão</summary><p>Todos entram como equipa. Toca no grupo para o mudar.</p>'+s.roster.map(p=>'<div class="row name"><b>'+esc(p.name)+'</b>'+button(p.group==='T'?'Equipa':'Acompanhante','group:'+p.id)+button('Retirar','remove:'+p.id,'alt')+'</div>').join('')+button('Guardar acesso privado','backup','alt')+button('Eliminar sala e dados','delete','alt')+'</details></div>'+
   '<div class="ticket"><strong>RECURSOS<br>DESUMANOS</strong><h2>'+name+'</h2><b>Sala '+esc(room)+'</b>'+qr(invite())+'Lê o QR e escreve o teu nome.<small>'+esc(invite())+'</small>'+button('Imprimir convite','print')+button('Copiar convite','copy','alt')+'</div></div>'
 }else{
  html+='<label>'+c+' / '+(s.compare?'Lá em casa · Os dois grupos votam na equipa':rules[c[0]])+'</label><h1>'+esc(s.prompt||questions[c])+'</h1>'
  if(s.phase==='vote'){
   html+='<div id="count"></div>'
   if(admin)html+=button('Fechar e revelar','show')
   else if(s.options)html+='<div id="choices"><input placeholder="Procurar nome" id="filter">'+button('Passar','vote:','alt')+'<div class="vote">'+s.options.sort((a,b)=>a.name.localeCompare(b.name,'pt')).map(p=>button(p.name,'vote:'+p.id)).join('')+'</div></div>'
   else html+='<p>'+(s.voted?'Resposta registada.':'Aguarda a revelação.')+'</p>'
  }
  if(s.phase==='result')html+='<label>ESCOLHA DA SALA</label><h1><span>'+(s.top.map(t=>esc(t.name)+' · '+t.n).join('<br>')||'Sem votos')+'</span></h1>'
  if(s.phase==='pair')html+='<h2>De costas voltadas, levantem as placas ao sinal.</h2><p>EU + O MEU PAR vale um ponto. A organização aponta a pontuação das duplas.</p>'
  if(admin)html+=(s.phase!=='vote'?pick():'')+button('Voltar à sala de espera','lobby','alt')
 }
 const open=$('settings')?.open
 root.innerHTML=html
 if(open&&$('settings'))$('settings').open=true
 if($('pick')){$('compare').checked=compare;$('compare').onchange=e=>compare=e.target.checked;const show=()=>{selected=$('pick').value;$('compareBox').hidden=selected[0]!=='C';$('preview').textContent=rules[selected[0]]+' — '+questions[selected]};$('pick').onchange=show;show()}
 if($('filter'))$('filter').oninput=e=>root.querySelectorAll('.vote button').forEach(el=>el.hidden=!el.textContent.toLowerCase().includes(e.target.value.toLowerCase()))
}
function tick(){
 if(!$('count'))return
 let n=Math.max(0,Math.ceil((deadline-Date.now())/1000))
 $('count').textContent=(n?n+' s':'Tempo esgotado')+' · '+screen.votes+' respostas'
 if($('choices')&&!n)$('choices').hidden=true
}
root.onclick=async e=>{
 const act=e.target.dataset.act;if(!act)return
 const [op,id]=act.split(':')
 if(op==='print'){if(['localhost','127.0.0.1'].includes(location.hostname))return alert('Abre o endereço IP da rede indicado na consola antes de imprimir.');return window.print()}
 if(op==='display'||op==='viewer'){
  const dest=base+'t'+room+'#view='+screen.displayKey
  if(op==='display')window.open(dest,'_blank','noopener')
  else try{await navigator.clipboard.writeText(dest);msg.textContent='Ligação do projetor copiada.'}catch{prompt('Copia para o projetor',dest)}
  return
 }
 if(op==='copy'||op==='backup'){
  const str=invite()+(op==='backup'?'#host='+key:'')
  if(op==='backup'&&!confirm('Este acesso controla a sala. Guarda-o em privado e nunca o partilhes com os convidados.'))return
  try{await navigator.clipboard.writeText(str);msg.textContent='Ligação copiada.'}catch{prompt('Copia esta ligação',str)}
  return
 }
 if(['delete','remove'].includes(op)&&!confirm(op==='delete'?'Eliminar definitivamente a sala e os dados?':'Retirar esta pessoa?'))return
 if(op==='lobby'&&screen.phase==='vote'&&!confirm('Cancelar a votação em curso?'))return
 send(op,{id,target:id,card:selected,compare,round:screen?.round})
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
setInterval(()=>{if(room&&key&&!document.hidden)send('read')},2300)
setInterval(tick,250)
}
boot()
