param([switch]$Diagnostico)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$root=Join-Path (Split-Path $PSScriptRoot -Parent) 'android-local'
$env:ANDROID_HOME=Join-Path $root 'sdk'
$env:ANDROID_SDK_ROOT=$env:ANDROID_HOME
$env:ANDROID_USER_HOME=Join-Path $root 'user'
$env:ANDROID_AVD_HOME=Join-Path $root 'avd'
if(Test-Path "$HOME\.android\avd\Campeao.ini"){
 $env:ANDROID_USER_HOME="$HOME\.android"
 $env:ANDROID_AVD_HOME="$HOME\.android\avd"
}
$emu=Join-Path $env:ANDROID_HOME 'emulator\emulator.exe'
$adb=Join-Path $env:ANDROID_HOME 'platform-tools\adb.exe'
if(!(Test-Path (Join-Path $env:ANDROID_AVD_HOME 'Campeao.ini'))){throw 'Execute Instalar-Emulador.cmd primeiro.'}
function Invoke-CampeaoAdb {
 $output=& $adb -e @args
 if($LASTEXITCODE){throw 'Falha do ADB. Confira se ha um unico emulador em uso.'}
 $output
}
if($Diagnostico){
 & $emu -list-avds
 if($LASTEXITCODE){throw 'Falha ao consultar dispositivos.'}
 return
}
$devices=& $adb devices
if($LASTEXITCODE){throw 'ADB indisponivel.'}
if(!($devices | Where-Object {$_ -match '^emulator-'})){
 Start-Process -FilePath $emu -ArgumentList '-avd Campeao -no-snapshot'
}
$ready=$false
for($i=0;$i -lt 100;$i++){
 Start-Sleep -Seconds 3
 if((& $adb -e shell getprop sys.boot_completed 2>$null) -eq '1'){$ready=$true;break}
}
if(!$ready){throw 'Android nao inicializou em cinco minutos.'}
if(@(Invoke-CampeaoAdb emu avd name)[0] -ne 'Campeao'){throw 'Feche os demais emuladores.'}
$package='br.aabb.barcampeao.usb'
$installed=(Invoke-CampeaoAdb shell pm list packages $package) -contains "package:$package"
$version=0
if($installed){
 $info=(Invoke-CampeaoAdb shell dumpsys package $package) -join " "
 if($info -notmatch 'versionCode=(\d+)'){throw 'Nao foi possivel identificar a versao instalada.'}
 $version=[int]$Matches[1]
}
if($version -lt 11){
 $link='https://github.com/shokrivel/bar-campeao-aabb/actions/runs/50918620940/artifacts/17488999362'
 $expected='25b56820c91bf7b3127e493d02c1966035b4be6d72159622e0dde743e7392ff4'
 $zip=Get-ChildItem -LiteralPath "$HOME\Downloads" -File -Filter 'Bar-Campeao-Android-Teste*.zip' |
  Where-Object { $_.Length -eq 26244278 -and (Get-FileHash -LiteralPath $_.FullName).Hash -eq $expected } |
  Select-Object -First 1
 if($zip){
  $dest=Join-Path $root 'app-11'
  Expand-Archive -LiteralPath $zip.FullName -DestinationPath $dest -Force
  Invoke-CampeaoAdb install -r (Join-Path $dest 'Bar-Campeao-Teste.apk')
 }elseif(!$installed){
  throw "Baixe o ZIP 0.11 em $link"
 }else{
  Write-Warning "Versao anterior mantida. Para atualizar, salve o ZIP em Downloads e inicie novamente. $link"
 }
}
Invoke-CampeaoAdb reverse tcp:3877 tcp:3877
Invoke-CampeaoAdb shell am start -n br.aabb.barcampeao.usb/.MainActivity
Write-Host 'Mantenha esta janela aberta. Se solicitado, toque em Emulador ou USB.'
node server.cjs
