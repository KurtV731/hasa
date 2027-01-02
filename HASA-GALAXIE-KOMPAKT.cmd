@echo off
setlocal EnableExtensions DisableDelayedExpansion
title HASA - Kompakte Galaxiedatenbank
set "HASA_REPAIR_SELF=%~f0"
powershell.exe -NoProfile -Command "$t=[IO.File]::ReadAllText($env:HASA_REPAIR_SELF); $m='# HASA-POWERSHELL-BEGIN'; $i=$t.LastIndexOf($m); if($i -lt 0){exit 1}; & ([ScriptBlock]::Create($t.Substring($i+$m.Length)))"
set "RC=%errorlevel%"
echo.
pause
exit /b %RC%
# HASA-POWERSHELL-BEGIN
$ErrorActionPreference = 'Stop'
$root = 'C:\ppd\hasa'
$target = '17ac5670614e0041bdd1adbd6bc0061cff4f7b0d'
$branch = 'web-galaxy-compact'
$expectedOld = @{'galaxy.php'='9cc4f2b27de73b4cb2c1a92b5cb6f791cc2bfeaf925ca469f6e29d10ebd94380';'galaxy-read.php'='2f92c68c80ab334439723b6f84551da32afa75e1c43d40e544a3dc2a4df29450'}
$expectedNew = @{'galaxy.php'='1a010a410cac43223b0100e22d319a72c22ce83e4c078c115658cbd1cea99d84';'galaxy-read.php'='45aa6b7cea539a95334312c2c85380e5dfea300ef01e5765cacdcfd3036f30a2'}
$names = @('galaxy-read.php','galaxy.php')
$backup = Join-Path 'C:\ppd' ('HASA-GALAXIE-SICHERUNG-' + (Get-Date -Format 'yyyyMMdd-HHmmssfff'))
$utf8 = New-Object System.Text.UTF8Encoding($false,$true)
$uploadStarted = $false
function Q([string]$s) {
    if($s -match '[\r\n]'){throw 'Ungueltiger Pfad.'}
    return '"' + $s.Replace('"','""') + '"'
}
function GitStep([string[]]$argsList) {
    & git.exe -C $root @argsList
    if($LASTEXITCODE -ne 0){throw ('Git-Fehler: ' + $argsList[0])}
}
function HashFile([string]$path) {
    return (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
}
function HashText([string]$p) {
    $str=$utf8.GetString([IO.File]::ReadAllBytes($p)).Replace([string][char]13+[string][char]10,[string][char]10)
    $sha=[Security.Cryptography.SHA256]::Create()
    try {return [BitConverter]::ToString($sha.ComputeHash($utf8.GetBytes($str))).Replace('-','').ToLowerInvariant()}
    finally {$sha.Dispose()}
}
function SameText([string]$a,[string]$b) {
    $aa=$utf8.GetString([IO.File]::ReadAllBytes($a)).Replace("`r`n","`n")
    $bb=$utf8.GetString([IO.File]::ReadAllBytes($b)).Replace("`r`n","`n")
    return [string]::Equals($aa,$bb,[StringComparison]::Ordinal)
}
function RunWinSCP([string[]]$commands) {
    $scriptFile=Join-Path $backup ('winscp-'+[Guid]::NewGuid().ToString('N')+'.txt')
    $all=@('option batch off',('open '+(Q $site)),'option batch abort','option confirm off')+$commands+@('exit')
    [IO.File]::WriteAllLines($scriptFile,$all,(New-Object System.Text.UTF8Encoding($true)))
    try {
        & $winscp ('/script='+$scriptFile)
        if($LASTEXITCODE -ne 0){throw ('WinSCP meldet Fehler '+$LASTEXITCODE)}
    } finally { Remove-Item -LiteralPath $scriptFile -ErrorAction SilentlyContinue }
}
function DownloadApi([string]$dir) {
    $commands=@()
    foreach($name in $names){$commands+=('get -transfer=binary '+(Q ($remote+$name))+' '+(Q (Join-Path $dir $name)))}
    RunWinSCP $commands
}
function UploadApi([string]$dir,[string[]]$files) {
    $commands=@()
    foreach($name in $files){$commands+=('put -transfer=binary '+(Q (Join-Path $dir $name))+' '+(Q ($remote+$name)))}
    RunWinSCP $commands
}
if($env:HASA_GALAXIE_TEST_ONLY -eq 'CI_TEST_20270102'){
    $testDir=Join-Path ([IO.Path]::GetTempPath()) ('hasa-check-'+[Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $testDir | Out-Null
    try {
        $a=Join-Path $testDir 'a.txt';$b=Join-Path $testDir 'b.txt'
        [IO.File]::WriteAllText($a,"abc`r`n",$utf8)
        [IO.File]::WriteAllText($b,"abc`n",$utf8)
        if(-not (SameText $a $b)){throw 'Zeilenenden-Test fehlgeschlagen.'}
        [IO.File]::WriteAllText($b,'abc',$utf8)
        if((HashFile $b) -ne 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'){throw 'Hash-Test fehlgeschlagen.'}
        if(SameText $a $b){throw 'Unterschiede-Test fehlgeschlagen.'}
        if((HashText $a) -eq (HashText $b)){throw 'Normalisierungs-Test fehlgeschlagen.'}
        foreach($name in $names){
            $file=Join-Path (Join-Path $env:GITHUB_WORKSPACE '02 Website\api') $name
            if((HashText $file) -ne $expectedNew[$name]){throw ('Freigabe-Hash ungleich: '+$name)}
        }
        Write-Host 'PASS: CMD-Aufruf, PowerShell-Parser, SHA-256, Dateivergleich und Freigabe-Hashes.'
    } finally { Remove-Item -LiteralPath $testDir -Recurse -Force }
    exit 0
}
try {
    if(-not (Test-Path -LiteralPath (Join-Path $root '.git'))){throw 'HASA-Projektordner fehlt.'}
    if(-not (Get-Command git.exe -ErrorAction SilentlyContinue)){throw 'Git nicht gefunden.'}
    $winscp=@(${env:ProgramFiles(x86)},$env:ProgramFiles) |
        Where-Object { $_ } | ForEach-Object { Join-Path $_ 'WinSCP\WinSCP.com' } |
        Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
    if(-not $winscp){$w=Get-Command WinSCP.com -ErrorAction SilentlyContinue;if($w){$winscp=$w.Source}}
    if(-not $winscp){throw 'WinSCP.com nicht gefunden.'}
    $site='HASA-li';$remote='/hasa.li/api/'
    $settingsPath=Join-Path $env:LOCALAPPDATA 'HASA\server-update-hasa-li.json'
    if(Test-Path -LiteralPath $settingsPath){
        $settings=Get-Content -LiteralPath $settingsPath -Raw | ConvertFrom-Json
        if($settings.site -ne $site -or ($settings.remote.TrimEnd('/')+'/') -ne $remote){throw 'WinSCP-Profil weicht vom HASA-Ziel ab.'}
    }
    New-Item -ItemType Directory -Path $backup | Out-Null
    $oldServer=Join-Path $backup 'server-vorher'
    $newServer=Join-Path $backup 'server-nachher'
    $rollbackServer=Join-Path $backup 'server-ruecksicherung'
    $targetDir=Join-Path $backup 'git-neu'
    foreach($d in @($oldServer,$newServer,$rollbackServer,$targetDir)){New-Item -ItemType Directory -Path $d | Out-Null}
    Write-Host '[1/5] Hole die erfolgreich PHP-getestete Freigabe. Kein Git-Pull, kein Stash.'
    GitStep @('fetch','--no-tags','origin',$branch)
    $targetZip=Join-Path $targetDir 'api.zip'
    GitStep @('archive','--format=zip',('--output='+$targetZip),$target,'--','02 Website/api/galaxy-read.php','02 Website/api/galaxy.php')
    Expand-Archive -LiteralPath $targetZip -DestinationPath $targetDir -Force
    $targetApi=Join-Path $targetDir '02 Website\api'
    foreach($name in $names){if((HashText (Join-Path $targetApi $name)) -ne $expectedNew[$name]){throw ('Freigabe-Hash ungleich: '+$name)}}
    Write-Host '[2/5] Sichere beide aktuellen Serverdateien.'
    DownloadApi $oldServer
    Write-Host '[3/5] Pruefe die erwarteten Originale; fremde Aenderungen bleiben unangetastet.'
    $changes=@()
    foreach($name in $names){
        $live=Join-Path $oldServer $name
        $new=Join-Path $targetApi $name
        if(SameText $live $new){Write-Host ($name+': bereits aktuell');continue}
        $liveHash=HashText $live
        $knownLiveGalaxy='9b758b7aba963473831fc5de843de83851f4411ca08747a73047340723c7e3cd'
        if($liveHash -ne $expectedOld[$name] -and -not ($name -eq 'galaxy.php' -and $liveHash -eq $knownLiveGalaxy)){throw ($name+': unbekannte Serverfassung. Sicherung bitte Chatty geben. Kein Upload.')}
        Write-Host ($name+': erwartete Serverfassung bestaetigt')
        $changes+=$name
    }
    if($changes.Count -gt 0){
        Write-Host '[4/5] Lade nur die zwei freigegebenen Galaxiedateien hoch (API zuerst).'
        $uploadStarted=$true
        UploadApi $targetApi $changes
    }else{Write-Host '[4/5] Dateien sind bereits aktuell. Kein Upload erforderlich.'}
    Write-Host '[5/5] Download-Pruefung nach dem Upload.'
    DownloadApi $newServer
    foreach($name in $names){
        $actual=Join-Path $newServer $name
        $expected=Join-Path $targetApi $name
        if($changes -contains $name){
            if((HashFile $actual) -ne (HashFile $expected)){throw ('Pruefsumme ungleich: '+$name)}
        }elseif(-not (SameText $actual $expected)){throw ('Inhalt ungleich: '+$name)}
    }
    $uploadStarted=$false
    Write-Host 'FERTIG: Kompakte Galaxiedatenbank auf hasa.li verifiziert.' -ForegroundColor Green
    Write-Host 'Keine weiteren Serverdateien oder lokalen Projektdateien wurden geaendert.'
    Write-Host ('Sicherung: '+$backup)
    try { Start-Process 'https://hasa.li/api/galaxy.php?round=8' } catch {}
    exit 0
} catch {
    Write-Host ('FEHLER: '+$_.Exception.Message) -ForegroundColor Red
    if($uploadStarted){
        Write-Host 'Ruecksicherung beider zuvor gesicherten Serverdateien ...' -ForegroundColor Yellow
        try {
            UploadApi $oldServer $names
            DownloadApi $rollbackServer
            foreach($name in $names){
                if((HashFile (Join-Path $oldServer $name)) -ne (HashFile (Join-Path $rollbackServer $name))){throw ('Ruecksicherung unbestaetigt: '+$name)}
            }
            Write-Host 'Ruecksicherung beider Originale erfolgreich verifiziert.' -ForegroundColor Green
        } catch { Write-Host ('Ruecksicherung nicht bestaetigt: '+$_.Exception.Message) -ForegroundColor Red }
    }else{Write-Host 'Kein Upload wurde begonnen.'}
    if(Test-Path -LiteralPath $backup){Write-Host ('Sicherung: '+$backup);Start-Process explorer.exe $backup}
    exit 1
}