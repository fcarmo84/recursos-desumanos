param([string]$Servidor='.\MSSQLSERVER2019',[string]$Base='Jogosp2025',[string]$Utilizador='jogosp2025')
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Data
$file=Join-Path $PSScriptRoot 'site\App_Data\privado.config'
[xml]$xml=Get-Content -Raw -Encoding UTF8 $file
$db=$xml.appSettings.add | Where-Object {$_.key -eq 'RD_SQL'}
$pin=$xml.appSettings.add | Where-Object {$_.key -eq 'RD_CODIGO'}
if ($pin.value -ne 'SUBSTITUIR') { throw 'Ficheiro ja configurado. Preserva-o nas atualizacoes.' }
$secret=Read-Host "Palavra-passe SQL para $Utilizador em $Servidor / $Base" -AsSecureString
if (!$secret.Length){throw 'Falta a palavra-passe.'}
$ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
try {
 $sql=New-Object System.Data.SqlClient.SqlConnectionStringBuilder
 $sql['Data Source']=$Servidor
 $sql['Initial Catalog']=$Base
 $sql['User ID']=$Utilizador
 $sql['Password']=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
 $sql['Encrypt']=$true
 $sql['TrustServerCertificate']=$false
 $sql['Application Name']='RecursosDesumanos'
 $sql['Connect Timeout']=10
 $db.SetAttribute('value',$sql.ConnectionString)
} finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
$bytes=New-Object byte[] 16
$rng=[Security.Cryptography.RandomNumberGenerator]::Create()
try{$rng.GetBytes($bytes)}finally{$rng.Dispose()}
$codigo=[BitConverter]::ToString($bytes).Replace('-','')
$pin.SetAttribute('value',$codigo)
$xml.Save($file)
Write-Host 'Configuracao privada pronta. Guarda o codigo abaixo num local privado.'
Write-Host "Codigo para criar salas: $codigo"
