# Installs Lithophane Studio for this Windows user: copies the app to
# %LOCALAPPDATA%\Programs\Lithophane Studio and adds Start menu and desktop shortcuts that open it
# in its own window (Edge or Chrome app mode, with its own profile so it has its own taskbar icon).
# No admin rights needed. Run it again after rebuilding to update; saved settings are kept.
param([switch]$Launch, [switch]$NoDesktop)
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$html = Join-Path $root 'Lithophane Studio.html'
if (-not (Test-Path $html)) { throw "Lithophane Studio.html was not found next to the installer. Run 'node build.js' first." }
$dest = Join-Path $env:LOCALAPPDATA 'Programs\Lithophane Studio'

function Find-Browser {
  foreach ($exe in @('msedge.exe', 'chrome.exe')) {
    foreach ($hive in @('HKCU:', 'HKLM:', 'HKLM:\SOFTWARE\WOW6432Node')) {
      $key = "$hive\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\$exe"
      if ($hive -like '*WOW6432Node') { $key = "$hive\Microsoft\Windows\CurrentVersion\App Paths\$exe" }
      try { $p = (Get-ItemProperty -Path $key -ErrorAction Stop).'(default)'; if ($p -and (Test-Path $p)) { return $p } } catch {}
    }
  }
  foreach ($p in @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Google\Chrome\Application\chrome.exe")) { if (Test-Path $p) { return $p } }
  throw 'Microsoft Edge or Google Chrome is needed to run Lithophane Studio.'
}
$browser = Find-Browser

New-Item -ItemType Directory -Force -Path $dest | Out-Null
Copy-Item -Force $html (Join-Path $dest 'Lithophane Studio.html')
Copy-Item -Force (Join-Path $PSScriptRoot 'app.ico') (Join-Path $dest 'app.ico')
Copy-Item -Force (Join-Path $PSScriptRoot 'uninstall.ps1') (Join-Path $dest 'uninstall.ps1')

$url = ([Uri](Join-Path $dest 'Lithophane Studio.html')).AbsoluteUri
$profileDir = Join-Path $dest 'profile'
$appArgs = "--app=`"$url`" --user-data-dir=`"$profileDir`" --no-first-run --no-default-browser-check"

# exports save straight into Downloads, without asking where. The browser rewrites its
# Preferences file when it closes, so the app has to be closed while this is set.
$running = { @(Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" | Where-Object { $_.CommandLine -like "*$profileDir*" }).Count -gt 0 }
if (& $running) {
  Write-Host 'Close Lithophane Studio to finish (waiting up to 10 minutes)...'
  for ($i = 0; $i -lt 600 -and (& $running); $i++) { Start-Sleep -Seconds 1 }
  if (& $running) { throw 'Lithophane Studio is still open. Close it and run the installer again.' }
  Start-Sleep -Seconds 1
}
$downloads = (New-Object -ComObject Shell.Application).NameSpace('shell:Downloads').Self.Path
$prefsFile = Join-Path $profileDir 'Default\Preferences'
Add-Type -AssemblyName System.Web.Extensions
$json = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$json.MaxJsonLength = [int]::MaxValue
$prefs = if (Test-Path $prefsFile) { $json.DeserializeObject([IO.File]::ReadAllText($prefsFile)) } else { @{} }
if (-not $prefs.ContainsKey('download') -or $prefs['download'] -isnot [Collections.IDictionary]) { $prefs['download'] = @{} }
$prefs['download']['prompt_for_download'] = $false
$prefs['download']['default_directory'] = $downloads
$prefs['download']['directory_upgrade'] = $true
New-Item -ItemType Directory -Force -Path (Split-Path $prefsFile) | Out-Null
[IO.File]::WriteAllText($prefsFile, $json.Serialize($prefs), (New-Object Text.UTF8Encoding $false))

$shell = New-Object -ComObject WScript.Shell
function New-Shortcut($path) {
  $s = $shell.CreateShortcut($path)
  $s.TargetPath = $browser
  $s.Arguments = $appArgs
  $s.WorkingDirectory = $dest
  $s.IconLocation = (Join-Path $dest 'app.ico') + ',0'
  $s.Description = 'Make lithophane lamps, light boxes and Christmas trees'
  $s.Save()
}
$startMenu = Join-Path ([Environment]::GetFolderPath('Programs')) 'Lithophane Studio.lnk'
New-Shortcut $startMenu
$desktop = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Lithophane Studio.lnk'
if (-not $NoDesktop) { New-Shortcut $desktop }

# listed in Settings > Apps so it can be removed like any other app
$reg = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\LithophaneStudio'
New-Item -Force -Path $reg | Out-Null
$uninst = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$(Join-Path $dest 'uninstall.ps1')`""
$vals = @{ DisplayName = 'Lithophane Studio'; DisplayIcon = (Join-Path $dest 'app.ico'); DisplayVersion = (Get-Date -Format 'yyyy.M.d'); Publisher = 'Personal'; InstallLocation = $dest; UninstallString = $uninst }
foreach ($k in $vals.Keys) { Set-ItemProperty -Path $reg -Name $k -Value $vals[$k] }
Set-ItemProperty -Path $reg -Name NoModify -Value 1 -Type DWord
Set-ItemProperty -Path $reg -Name NoRepair -Value 1 -Type DWord

Write-Host ''
Write-Host 'Lithophane Studio is installed.'
Write-Host "  App:        $dest"
Write-Host "  Start menu: Lithophane Studio"
if (-not $NoDesktop) { Write-Host "  Desktop:    Lithophane Studio" }
Write-Host "  Opens with: $browser"
if ($Launch) { Start-Process -FilePath $browser -ArgumentList $appArgs }
