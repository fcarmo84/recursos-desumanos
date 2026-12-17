param([string]$Base='https://jogos.p2025.pt')
$ErrorActionPreference='Stop'
$Base=$Base.TrimEnd('/')
if (([Uri]$Base).Scheme -ne 'https'){throw 'Usa HTTPS.'}
function Invoke-RdTest([hashtable]$Payload){
 $data=[Text.Encoding]::UTF8.GetBytes(($Payload|ConvertTo-Json -Compress))
 $res=Invoke-RestMethod -Uri "$Base/api.ashx" -Method Post -ContentType 'application/json; charset=utf-8' -Body $data -MaximumRedirection 0
 if($res.error){throw $res.error}
 return $res
}
function Assert-RdTest($ok,[string]$message){if(!$ok){throw $message}}
$admin=Invoke-WebRequest -UseBasicParsing -Uri "$Base/admin"
Assert-RdTest ($admin.Content -match 'routes.js') 'Verifica a raiz do site e o modo integrado do IIS.'
$secret=Read-Host 'Codigo de criacao da sala de teste' -AsSecureString
$ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
try{
 $created=Invoke-RdTest @{op='create';title='Ensaio automatico';hostName='Moderador';code=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)}
}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}
$id=$created.room
Assert-RdTest ($id -match '^[0-9]{8}$' -and $created.key) 'A API nao criou a sala.'
$hostKey=$created.key
try{
$catalog=Invoke-RdTest @{op='catalog'}
Assert-RdTest ($catalog.questions.B01) 'Verifica o catalogo SQL e a carta B01.'
Write-Host 'Perguntas ativas:' ($catalog.questions.PSObject.Properties | Measure-Object).Count
 foreach($prefix in @('s','t')){
  $page=Invoke-WebRequest -UseBasicParsing -Uri "$Base/$prefix$id"
  Assert-RdTest ($page.Content -match 'app.js') 'Falha ao abrir uma rota.'
 }
 $one=Invoke-RdTest @{op='join';room=$id;name='Teste A'}
 $two=Invoke-RdTest @{op='join';room=$id;name='Teste B'}
 $lobby=Invoke-RdTest @{op='read';room=$id;key=$hostKey}
 Assert-RdTest ($lobby.count -eq 3 -and $lobby.who -eq 'Moderador') 'Entradas em falta.'
 $start=Invoke-RdTest @{op='start';room=$id;key=$hostKey;card='B01'}
 Assert-RdTest ($start.prompt -eq $catalog.questions.B01) 'Pergunta SQL diferente da ronda.'
$ballot=@{op='vote';room=$id;key=$one.token;round=$start.round;target=$lobby.roster[2].id}
 $vote=Invoke-RdTest $ballot
 Assert-RdTest ($vote.votes -eq 1) 'O voto nao foi registado.'
 $repeat=$false
 try{Invoke-RdTest $ballot|Out-Null}catch{$repeat=$_.Exception.Message -like 'Voto indispon*'}
 Assert-RdTest $repeat 'O voto duplicado nao foi recusado.'
 $phone=Invoke-RdTest @{op='read';room=$id;key=$two.token}
 Assert-RdTest ($phone.options[0].self -and $phone.options[0].name -eq 'Teste B') 'Falta a opcao Eu.'
 $selfVote=Invoke-RdTest @{op='vote';room=$id;key=$two.token;round=$start.round;target=$phone.options[0].id}
 Assert-RdTest ($selfVote.votes -eq 2) 'Falhou o voto no proprio.'
 $hostVote=Invoke-RdTest @{op='vote';room=$id;key=$hostKey;round=$start.round;target=$lobby.roster[2].id}
 Assert-RdTest ($hostVote.votes -eq 3 -and $hostVote.voted) 'Falhou o voto do moderador.'
 $late=Invoke-RdTest @{op='join';room=$id;name='Convidado'}
 Assert-RdTest ($late.phase -eq 'waiting' -and !$late.options) 'Falhou a espera.'
 $result=Invoke-RdTest @{op='show';room=$id;key=$hostKey}
 $screen=Invoke-RdTest @{op='project';room=$id;key=$lobby.displayKey}
 Assert-RdTest ($screen.top[0].name -eq 'Teste B' -and !$screen.displayKey -and !$screen.roster) 'Falhou a leitura do projetor.'
 Assert-RdTest ($result.podium[0].rank -eq 1 -and $result.validVotes -eq 3 -and $result.eligibleCount -eq 3) 'Falhou o podio.'
 $winner=$result.podium[0].id
 $talk=Invoke-RdTest @{op='reply';room=$id;key=$hostKey;id=$winner;round=$start.round}
 Assert-RdTest ($talk.speaker -eq 'Teste B' -and $talk.left -eq 30000) 'Falhou a resposta.'
 $mine=Invoke-RdTest @{op='read';room=$id;key=$two.token}
 Assert-RdTest ($mine.myReply) 'Falhou o convite ao vencedor.'
 $done=Invoke-RdTest @{op='finishReply';room=$id;key=$two.token;id=$winner;round=$start.round}
 Assert-RdTest (!$done.speaker -and $done.podium[0].n -eq 3) 'Falhou o regresso ao podio.'
 $draw=Invoke-RdTest @{op='draw';room=$id;key=$hostKey;deck='B';seconds='45';large=$true}
 Assert-RdTest ($draw.phase -eq 'reading' -and ($draw.mine -or !$draw.card) -and $draw.reader -and $draw.left -eq 45000) 'Falhou o sorteio.'
 $reader=switch($draw.reader){
  'Teste A' {$one.token}
  'Teste B' {$two.token}
  'Moderador' {$hostKey}
  'Convidado' {$late.token}
 }
 $joined=Invoke-RdTest @{op='read';room=$id;key=$late.token}
 Assert-RdTest ($joined.phase -eq 'reading') 'O convidado nao entrou na ronda seguinte.'
 $private=Invoke-RdTest @{op='read';room=$id;key=$reader}
 Assert-RdTest ($private.mine -and $private.prompt -and $private.prompt -eq $catalog.questions.($private.card) -and $private.card -ne 'B01') 'Falhou a leitura privada.'
 $other=Invoke-RdTest @{op='pass';room=$id;key=$reader;round=$draw.round}
 Assert-RdTest ($other.reader -ne $draw.reader -and !$other.card) 'Falhou a passagem de vez.'
 $opened=Invoke-RdTest @{op='ready';room=$id;key=$hostKey;round=$draw.round}
 Assert-RdTest ($opened.left -eq 45000 -and $opened.card -eq $private.card -and $opened.prompt -eq $private.prompt) 'Falhou o tempo de resposta.'
 $mobile=Invoke-RdTest @{op='read';room=$id;key=$two.token}
 Assert-RdTest ($mobile.prompt -eq $private.prompt) 'A pergunta da votacao nao chegou ao participante.'
 $plus=Invoke-RdTest @{op='extend';room=$id;key=$hostKey;round=$draw.round}
 Assert-RdTest ($plus.left -gt 45000 -and $plus.phase -eq 'vote') 'Falhou o prolongamento.'
 $back=Invoke-RdTest @{op='skip';room=$id;key=$hostKey;round=$draw.round}
 Assert-RdTest ($back.phase -eq 'lobby') 'Falhou o salto.'
 Invoke-RdTest @{op='partner';room=$id;key=$one.token;id=$lobby.roster[2].id}|Out-Null
 Invoke-RdTest @{op='partner';room=$id;key=$two.token;id=$lobby.roster[1].id}|Out-Null
 $pair=Invoke-RdTest @{op='draw';room=$id;key=$hostKey;deck='F'}
 Invoke-RdTest @{op='ready';room=$id;key=$hostKey;round=$pair.round}|Out-Null
 foreach($k in @($one.token,$two.token)){
  Invoke-RdTest @{op='vote';room=$id;key=$k;round=$pair.round;target=$lobby.roster[1].id}|Out-Null
 }
 Invoke-RdTest @{op='show';room=$id;key=$hostKey}|Out-Null
 $score=Invoke-RdTest @{op='read';room=$id;key=$two.token}
 Assert-RdTest ($score.score -eq 1 -and $score.hit) 'Falhou a pontuacao da dupla.'
 Write-Host 'OK: sala, votos, sorteio, tempos, salto e dupla.'
}finally{
 Invoke-RdTest @{op='delete';room=$id;key=$hostKey}|Out-Null
}
