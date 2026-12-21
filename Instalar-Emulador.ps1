param([string]$Root=(Join-Path (Split-Path $PSScriptRoot -Parent) 'android-local'),[switch]$LocalOnly)
$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
$Root=[IO.Path]::GetFullPath($Root)
$cache=Join-Path $Root 'downloads'
$sdk=Join-Path $Root 'sdk'
$tools=Join-Path $sdk 'cmdline-tools'
$system=Join-Path $sdk 'system-images\android-34\default'
$avd=Join-Path $Root 'avd'
foreach($folder in @($Root,$cache,$sdk,$tools,$system,$avd)){
 if(!(Test-Path -LiteralPath $folder)){[void][IO.Directory]::CreateDirectory($folder)}
}
function Get-AndroidPackage([string]$Url,[string]$Hash,[int64]$Size,[string]$Out,[string]$Probe){
 if(Test-Path -LiteralPath (Join-Path $Out $Probe)){return}
 $name=[IO.Path]::GetFileName($Url)
 $file=Join-Path "$HOME\Downloads" $name
 if(!(Test-Path -LiteralPath $file)){$file=Join-Path $cache $name}
 if(!(Test-Path -LiteralPath $file)){
  if($LocalOnly){throw "Falta $name"}
  Write-Host "Baixando $name..."
  $part=$file+'.part'
  Invoke-WebRequest -Uri $Url -OutFile $part -UseBasicParsing -TimeoutSec 1200
  if((Get-Item -LiteralPath $part).Length -ne $Size){throw "Tamanho incorreto para $name"}
  Move-Item -LiteralPath $part -Destination $file
 }
 Write-Host "Verificando $name..."
 if((Get-Item -LiteralPath $file).Length -ne $Size){throw "Arquivo incompleto: $name"}
 $algorithm=if($Hash.Length -eq 64){'SHA256'}else{'SHA1'}
 if((Get-FileHash -LiteralPath $file -Algorithm $algorithm).Hash -ne $Hash){throw "Verificacao falhou: $name"}
 & tar.exe -xf $file -C $Out
 if($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath (Join-Path $Out $Probe))){throw "Falha na extracao de $name"}
}
$needs=@()
try{Get-AndroidPackage 'https://edgedl.me.gvt1.com/android/studio/ide-zips/2026.2.3.7/android-studio-rabbit3-patch1-windows.zip' '7192f02b942201a2642d3915b35f3074a4d9c1079010d5b0944752e07c4e03bc' 1532817371 $Root 'android-studio\jbr\bin\java.exe'}catch{$needs+=$_.Exception.Message}
try{Get-AndroidPackage 'https://dl.google.com/android/repository/emulator-windows_x64-16970787.zip' '7599293267e61ce67423f87848ff8219da09258b' 456613348 $sdk 'emulator\emulator.exe'}catch{$needs+=$_.Exception.Message}
try{Get-AndroidPackage 'https://dl.google.com/android/repository/platform-tools_r37.0.3-win.zip' '7fea85bc18d0480bc81d3603952d666f49496e5a' 8188601  $sdk 'platform-tools\adb.exe'}catch{$needs+=$_.Exception.Message}
try{Get-AndroidPackage 'https://dl.google.com/android/repository/commandlinetools-win-17093898_latest.zip' '967ec3b35648fec8bb5720e2745b04073767a1ce' 148405829 $tools 'cmdline-tools\bin\avdmanager.bat'}catch{$needs+=$_.Exception.Message}
try{Get-AndroidPackage 'https://dl.google.com/android/repository/sys-img/android/x86_64-34_r04.zip' '5f6a249f9bc3b1b4c459b13ce2eb646c9680bed1' 720747116 $system 'x86_64\system.img'}catch{$needs+=$_.Exception.Message}
if($needs.Count){throw ($needs -join [Environment]::NewLine)}
$env:JAVA_HOME=Join-Path $Root 'android-studio\jbr'
$env:ANDROID_HOME=$sdk
$env:ANDROID_SDK_ROOT=$sdk
$env:ANDROID_USER_HOME=Join-Path $Root 'user'
$env:ANDROID_AVD_HOME=$avd
[void][IO.Directory]::CreateDirectory($env:ANDROID_USER_HOME)
if(!(Test-Path (Join-Path $tools 'latest'))){
 $dest=Join-Path $tools 'latest'
 [void][IO.Directory]::CreateDirectory($dest)
 Copy-Item -Path (Join-Path $tools 'cmdline-tools\*') -Destination $dest -Recurse
}
$emu=Join-Path $sdk 'emulator\emulator.exe'
& $emu -version
if($LASTEXITCODE -ne 0){throw 'O emulador nao iniciou.'}
if(Test-Path "$HOME\.android\avd\Campeao.ini"){
 $env:ANDROID_AVD_HOME="$HOME\.android\avd"
 $env:ANDROID_USER_HOME="$HOME\.android"
 if((& $emu -list-avds) -contains 'Campeao'){Write-Host 'Campeao ja instalado.';return}
 throw 'Confira o perfil existente.'
}
& $emu -accel-check
if($LASTEXITCODE -ne 0){throw 'Confira a virtualizacao e a Plataforma de Hipervisor do Windows.'}
$dir=Join-Path $avd 'Campeao.avd'
if(!(Test-Path -LiteralPath (Join-Path $avd 'Campeao.ini'))){
 'no' | & (Join-Path $tools 'latest\bin\avdmanager.bat') create avd -n Campeao -p $dir -k 'system-images;android-34;default;x86_64' -d pixel_5
 if($LASTEXITCODE -ne 0){throw 'Nao foi possivel criar o dispositivo Campeao.'}
}
$dir=Join-Path $avd 'Campeao.avd'
if(!(Test-Path (Join-Path $dir 'config.ini'))){throw 'Configuracao ausente.'}
[IO.File]::WriteAllLines((Join-Path $avd 'Campeao.ini'),[string[]]@('avd.ini.encoding=UTF-8',"path=$dir",'target=android-34'))
$devices=& $emu -list-avds
if($devices -notcontains 'Campeao'){throw 'Dispositivo nao encontrado.'}
Write-Host 'Android 14 pronto. Execute Iniciar-Emulador.cmd.'

