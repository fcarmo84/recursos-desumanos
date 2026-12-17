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
 $created=Invoke-RdTest @{op='create';title='Ensaio automatico';code=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)}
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
 Assert-RdTest ($lobby.count -eq 2) 'Entradas em falta.'
 $start=Invoke-RdTest @{op='start';room=$id;key=$hostKey;card='B01'}
 Assert-RdTest ($start.prompt -eq $catalog.questions.B01) 'Pergunta SQL diferente da ronda.'
$ballot=@{op='vote';room=$id;key=$one.token;round=$start.round;target=$lobby.roster[1].id}
 $vote=Invoke-RdTest $ballot
 Assert-RdTest ($vote.votes -eq 1) 'O voto nao foi registado.'
 $repeat=$false
 try{Invoke-RdTest $ballot|Out-Null}catch{$repeat=$_.Exception.Message -like 'Voto indispon*'}
 Assert-RdTest $repeat 'O voto duplicado nao foi recusado.'
 $result=Invoke-RdTest @{op='show';room=$id;key=$hostKey}
 $screen=Invoke-RdTest @{op='project';room=$id;key=$lobby.displayKey}
 Assert-RdTest ($screen.top[0].name -eq 'Teste B' -and !$screen.displayKey -and !$screen.roster) 'Falhou a leitura do projetor.'
 Write-Host 'OK: sala, rotas, participantes, voto, duplicado, resultado e projetor.'
}finally{
 Invoke-RdTest @{op='delete';room=$id;key=$hostKey}|Out-Null
}
