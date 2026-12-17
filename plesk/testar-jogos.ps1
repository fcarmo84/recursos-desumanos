param([string]$Base='https://jogos.p2025.pt')
$ErrorActionPreference='Stop'
$Base=$Base.TrimEnd('/')
if (([Uri]$Base).Scheme -ne 'https'){throw 'Usa HTTPS.'}
function Invoke-Jogos([hashtable]$Payload){
 $data=[Text.Encoding]::UTF8.GetBytes(($Payload|ConvertTo-Json -Compress))
 $res=Invoke-RestMethod -Uri "$Base/api.ashx" -Method Post -ContentType 'application/json; charset=utf-8' -Body $data -MaximumRedirection 0
 if($res.error){throw $res.error}
 return $res
}
function Confirm-Jogos($ok,[string]$message){if(!$ok){throw $message}}
$secret=Read-Host 'Codigo privado de criacao de salas' -AsSecureString
$ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
try{
 $games=[ordered]@{rd='ABCDEF';amigos='MNOP';adultos='GHIJKL';dois='QRST';familia='UVWX'}
 foreach($game in $games.Keys){
  $isAdult=$game -eq 'adultos'
  $room=Invoke-Jogos @{op='create';game=$game;adult=$isAdult;title="Teste $game";hostName='Ana';code=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)}
  $id=$room.room
  $key=$room.key
  Confirm-Jogos ($id -match '^[0-9]{8}$' -and $key) 'Falhou a criacao.'
  try{
   $info=Invoke-Jogos @{op='info';room=$id}
   Confirm-Jogos ($info.game -eq $game) 'Jogo inesperado.'
   $catalog=Invoke-Jogos @{op='catalog';room=$id;key=$key}
   $codes=@($catalog.questions.PSObject.Properties.Name)
   $expect=if($game -in @('rd','adultos')){240}else{60}
   Confirm-Jogos ($codes.Count -eq $expect) "Numero de perguntas diferente do catalogo de origem em $game."
   foreach($c in $codes){Confirm-Jogos ($games[$game].Contains($c.Substring(0,1))) "Carta indevida em $game."}
   if($isAdult){
    $refused=$false
    try{Invoke-Jogos @{op='join';room=$id;name='Menos'} | Out-Null}catch{$refused=$_.Exception.Message -like '*18 anos*'}
    Confirm-Jogos $refused 'Entrada sem confirmar idade.'
   }
   $player=Invoke-Jogos @{op='join';room=$id;name='Rui';adult=$isAdult}
   $list=Invoke-Jogos @{op='read';room=$id;key=$key}
   $first=$list.roster[0].id
   $second=$list.roster[1].id
   if($game -eq 'dois'){
    Invoke-Jogos @{op='partner';room=$id;key=$key;id=$second}|Out-Null
    Invoke-Jogos @{op='partner';room=$id;key=$player.token;id=$first}|Out-Null
   }
   $foreign=if($isAdult){'B01'}else{'I01'}
   $refused=$false
   try{Invoke-Jogos @{op='start';room=$id;key=$key;card=$foreign}|Out-Null}catch{$refused=$_.Exception.Message -like 'Carta inv*'}
   Confirm-Jogos $refused 'Falhou o isolamento do catalogo.'
   $card=if($game -eq 'rd'){'B01'}else{$games[$game].Substring(0,1)+'01'}
   $v=Invoke-Jogos @{op='start';room=$id;key=$key;card=$card}
   Confirm-Jogos ($v.prompt -eq $catalog.questions.($card)) 'Texto incorreto.'
   foreach($k in @($key,$player.token)){Invoke-Jogos @{op='vote';room=$id;key=$k;round=$v.round;target=$first}|Out-Null}
   $result=Invoke-Jogos @{op='show';room=$id;key=$key}
   Confirm-Jogos ($result.votes -eq 2) 'Faltam votos.'
   if($game -eq 'dois'){Confirm-Jogos ($result.score -eq 1) 'Falhou a sintonia.'}
   if($isAdult){
    $story=Invoke-Jogos @{op='draw';room=$id;key=$key;deck='L'}
    if($story.mine){$reader=$key;$listener=$player.token}else{$reader=$player.token;$listener=$key}
    Invoke-Jogos @{op='ready';room=$id;key=$reader;round=$story.round}|Out-Null
    Invoke-Jogos @{op='vote';room=$id;key=$listener;round=$story.round;target='sim'}|Out-Null
    $final=Invoke-Jogos @{op='show';room=$id;key=$key}
    Confirm-Jogos ($final.top[0].n -eq 1) 'Falhou Confessa ou passa.'
   }
   Write-Host "OK $game - $expect perguntas"
  }finally{Invoke-Jogos @{op='delete';room=$id;key=$key}|Out-Null}
 }
}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}
