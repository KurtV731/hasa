$ErrorActionPreference = 'Stop'
$winscp = Join-Path ${env:ProgramFiles(x86)} 'WinSCP/WinSCP.com'
if (!(Test-Path $winscp)) { $winscp = Join-Path $env:ProgramFiles 'WinSCP/WinSCP.com' }
if (!(Test-Path $winscp)) { throw 'WinSCP.com wurde nicht gefunden.' }
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$website = Join-Path $root '02 Website'
$download = Join-Path $website 'download'
$assets = Join-Path $website 'assets'
$anleitung = Join-Path $website 'anleitung'
$hilfe = Join-Path $website 'hilfe'
$aktualisieren = Join-Path $website 'aktualisieren'
$impressum = Join-Path $website 'impressum'
$datenschutz = Join-Path $website 'datenschutz'
$index = Join-Path $website 'index.html'
$robots = Join-Path $website 'robots.txt'
$sitemap = Join-Path $website 'sitemap.xml'
if (!(Test-Path $robots -PathType Leaf) -or !(Test-Path $sitemap -PathType Leaf)) { throw 'robots.txt oder sitemap.xml fehlt.' }
if (!(Test-Path $download)) { throw 'Lokaler Downloadordner wurde nicht gefunden.' }
if (!(Test-Path $assets)) { throw 'Lokaler Website-Assetordner wurde nicht gefunden.' }
if (!(Test-Path (Join-Path $anleitung 'index.html'))) { throw 'Die Website-Anleitung wurde nicht gefunden.' }
if (!(Test-Path (Join-Path $hilfe 'index.html'))) { throw 'Die Website-Hilfe wurde nicht gefunden.' }
if (!(Test-Path (Join-Path $aktualisieren 'index.html'))) { throw 'Die Website-Updatehilfe wurde nicht gefunden.' }
if (!(Test-Path (Join-Path $impressum 'index.html'))) { throw 'Das HASA-Impressum wurde nicht gefunden.' }
if (!(Test-Path (Join-Path $datenschutz 'index.html'))) { throw 'Die HASA-Datenschutzerklaerung wurde nicht gefunden.' }
if (!(Test-Path $index)) { throw 'Die HASA-Startseite index.html wurde nicht gefunden.' }
$script = Join-Path $env:TEMP ('hasa-publish-' + [guid]::NewGuid() + '.txt')
try {
 @('option batch abort','option confirm off','open "HASA-li"',('put "' + $index + '" /hasa.li/index.html'),('put "' + $robots + '" /hasa.li/robots.txt'),('put "' + $sitemap + '" /hasa.li/sitemap.xml'),('put "' + $assets + '" /hasa.li/'),('put "' + $download + '" /hasa.li/'),('put "' + $anleitung + '" /hasa.li/'),('put "' + $hilfe + '" /hasa.li/'),('put "' + $aktualisieren + '" /hasa.li/'),('put "' + $impressum + '" /hasa.li/'),('put "' + $datenschutz + '" /hasa.li/'),'exit') | Set-Content -Encoding UTF8 $script
 & $winscp /script=$script
 if ($LASTEXITCODE -ne 0) { throw 'Upload fehlgeschlagen. Bitte die WinSCP-Meldung prüfen.' }
 Write-Host 'Upload abgeschlossen: Startseite, Download, Assets, Anleitung, Hilfe, Updatehilfe, Impressum, Datenschutz, robots.txt und sitemap.xml.'
} finally { Remove-Item $script -ErrorAction SilentlyContinue }
