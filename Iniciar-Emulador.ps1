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
if(!((Invoke-CampeaoAdb shell pm list packages br.aabb.barcampeao.usb) -contains 'package:br.aabb.barcampeao.usb')){
$zip=Join-Path "$HOME\Downloads" 'Bar-Campeao-Android-Teste.zip'
if(!(Test-Path $zip)){throw 'Baixe o ZIP do APK em https://github.com/shokrivel/bar-campeao-aabb/actions/runs/50854900322/artifacts/17461973636'}
if((Get-FileHash $zip).Hash -ne '9d48b500778eff1891777ca695cb57d164be22f7ee2d43e5b04666d77d58e5b6'){throw 'Arquivo diferente do APK de teste 0.8 esperado.'}
$dest=Join-Path $root 'app-08'
Expand-Archive -LiteralPath $zip -DestinationPath $dest -Force
 Invoke-CampeaoAdb install -r (Join-Path $dest 'Bar-Campeao-Teste.apk')
}
Invoke-CampeaoAdb reverse tcp:3877 tcp:3877
Invoke-CampeaoAdb shell am start -n br.aabb.barcampeao.usb/.MainActivity
Write-Host 'Mantenha esta janela aberta. Se solicitado, toque em Emulador ou USB.'
node server.cjs
