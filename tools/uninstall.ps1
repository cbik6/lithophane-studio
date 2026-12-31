# Removes Lithophane Studio for this Windows user. Saved settings and the last session live in the app's
# profile folder; they are kept unless you answer y (or pass -RemoveData).
param([switch]$RemoveData)
$dest = Join-Path $env:LOCALAPPDATA 'Programs\Lithophane Studio'

foreach ($p in @((Join-Path ([Environment]::GetFolderPath('Programs')) 'Lithophane Studio.lnk'), (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Lithophane Studio.lnk'))) {
  if (Test-Path $p) { Remove-Item -Force $p }
}
Remove-Item -Force -Recurse -ErrorAction SilentlyContinue 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\LithophaneStudio'

if (-not $RemoveData) {
  $a = Read-Host 'Also delete your saved settings and last session? Back them up first from the app if you want them (y/N)'
  $RemoveData = ($a -match '^(y|yes)$')
}
if (Test-Path $dest) {
  Get-ChildItem -Force $dest | Where-Object { $RemoveData -or $_.Name -ne 'profile' } | Remove-Item -Force -Recurse -ErrorAction SilentlyContinue
  if ($RemoveData) { Remove-Item -Force -Recurse -ErrorAction SilentlyContinue $dest }
}
Write-Host 'Lithophane Studio was removed.'
if (-not $RemoveData) { Write-Host "Your saved settings are still in $dest\profile and come back if you install again." }
