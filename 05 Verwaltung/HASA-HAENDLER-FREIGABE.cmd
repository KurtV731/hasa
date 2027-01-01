@echo off
setlocal EnableExtensions DisableDelayedExpansion
title HASA - Haendlerstatistik Freigabe
set "HASA_REPAIR_SELF=%~f0"
powershell.exe -NoProfile -Command "$t=[IO.File]::ReadAllText($env:HASA_REPAIR_SELF); $m='# HASA-POWERSHELL-BEGIN'; $i=$t.LastIndexOf($m); if($i -lt 0){exit 1}; & ([ScriptBlock]::Create($t.Substring($i+$m.Length)))"
set "RC=%errorlevel%"
echo.
pause
exit /b %RC%
# HASA-POWERSHELL-BEGIN
$ErrorActionPreference = 'Stop'
$root = 'C:\ppd\hasa'
$base = 'afc2bc538082939424cf1df690aa99bacbc112ea'
$target = '748372dc2e36401fbf1f3fd6908cff10209b0726'
$branch = 'deploy/haendler-live-20270101'
$expectedCatalog = '91f688dd0855fedaa3be374b0f5e315858d26f71bb61fd2de70031abe43d98f1'
$names = @('events-service.php','event-catalog.php')
$backup = Join-Path 'C:\ppd' ('HASA-HAENDLER-FREIGABE-' + (Get-Date -Format 'yyyyMMdd-HHmmssfff'))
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
if($env:HASA_FREIGABE_TEST_ONLY -eq 'CI_TEST_20270101'){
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
        Write-Host 'PASS: CMD-Aufruf, PowerShell-Parser, SHA-256 und Dateivergleich.'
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
    $baseDir=Join-Path $backup 'git-basis'
    $targetDir=Join-Path $backup 'git-neu'
    foreach($d in @($oldServer,$newServer,$rollbackServer,$baseDir,$targetDir)){New-Item -ItemType Directory -Path $d | Out-Null}
    Write-Host '[1/5] Hole die erfolgreich PHP-getestete Freigabe. Kein Git-Pull, kein Stash.'
    GitStep @('fetch','--no-tags','origin',$branch)
    $baseZip=Join-Path $baseDir 'api.zip'
    $targetZip=Join-Path $targetDir 'api.zip'
    GitStep @('archive','--format=zip',('--output='+$baseZip),$base,'--','02 Website/api/events-service.php')
    GitStep @('archive','--format=zip',('--output='+$targetZip),$target,'--','02 Website/api/events-service.php','02 Website/api/event-catalog.php')
    Expand-Archive -LiteralPath $baseZip -DestinationPath $baseDir -Force
    Expand-Archive -LiteralPath $targetZip -DestinationPath $targetDir -Force
    $targetApi=Join-Path $targetDir '02 Website\api'
    Write-Host '[2/5] Sichere beide aktuellen Serverdateien.'
    DownloadApi $oldServer
    Write-Host '[3/5] Pruefe die erwarteten Originale; fremde Aenderungen bleiben unangetastet.'
    $changes=@()
    foreach($name in $names){
        $live=Join-Path $oldServer $name
        $new=Join-Path $targetApi $name
        if(SameText $live $new){Write-Host ($name+': bereits aktuell');continue}
        if($name -eq 'event-catalog.php'){
            if((HashFile $live) -ne $expectedCatalog){throw 'Der Live-Katalog wurde seit der Sicherung erneut geaendert. Kein Upload.'}
        }else{
            $old=Join-Path $baseDir '02 Website\api\events-service.php'
            if(-not (SameText $live $old)){throw 'Der Live-Ereignisdienst weicht von der bekannten Basis ab. Kein Upload.'}
        }
        Write-Host ($name+': erwartete Serverfassung bestaetigt')
        $changes+=$name
    }
    if($changes.Count -gt 0){
        Write-Host '[4/5] Lade nur die zwei freigegebenen Haendlerdateien hoch.'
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
    Write-Host 'FERTIG: Beide freigegebenen PHP-Dateien sind auf hasa.li verifiziert.' -ForegroundColor Green
    Write-Host 'Keine weiteren Serverdateien oder lokalen Projektdateien wurden geaendert.'
    Write-Host ('Sicherung: '+$backup)
    try { Start-Process 'https://hasa.li/api/events.php?view=sheet&round=8&type=trader' } catch {}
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
