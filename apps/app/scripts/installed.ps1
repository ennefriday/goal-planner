# Installs the test app as a user would, and checks what Windows made of it. GitHub runs this after building the
# installer. Run it only on a computer that may lose its copy of "Goalwren Dev".
$ErrorActionPreference = 'Stop'
Set-Location "$PSScriptRoot/../src-tauri"

$id = 'app.goalwren.desktop.dev'
$name = 'Goalwren Dev'
$scheme = 'goalwren-dev'
$exe = "$env:LOCALAPPDATA\$name\goalwren-dev.exe"
$opens = "HKCU:\Software\Classes\$scheme\shell\open\command"
$address = "${scheme}://reminder/open/$('f' * 32)"

function Check([string]$what, [bool]$isTrue) {
  if (-not $isTrue) { throw "Not so: $what" }
  Write-Host "OK  $what"
}
function Wait-Until([int]$seconds, [scriptblock]$isTrue) {
  $end = (Get-Date).AddSeconds($seconds)
  while ((Get-Date) -lt $end) {
    if (& $isTrue) { return $true }
    Start-Sleep -Milliseconds 500
  }
  return $false
}
function Install([string[]]$options) {
  $setup = Get-ChildItem "target/release/bundle/nsis/${name}_*-setup.exe" | Select-Object -First 1
  $process = Start-Process $setup.FullName -ArgumentList $options -Wait -PassThru
  Check "the installer ends well ($options)" ($process.ExitCode -eq 0)
}
function Get-Running { @(Get-Process goalwren-dev -ErrorAction SilentlyContinue) }
# Notifications belong to the app whose id the shortcut carries.
function Get-ShortcutId {
  $folder = (New-Object -ComObject Shell.Application).Namespace([Environment]::GetFolderPath('Programs'))
  $folder.ParseName("$name.lnk").ExtendedProperty('System.AppUserModel.ID')
}

Install '/S'
Check 'the app is there' (Test-Path $exe)
Check 'the Start menu shortcut carries its id' ((Get-ShortcutId) -eq $id)
Check 'its address opens it' ((Get-ItemProperty $opens).'(default)' -eq "`"$exe`" `"%1`"")

cargo test --locked -p goalwren-reminders -- --ignored --nocapture
Check 'a reminder comes while the app is closed' ($LASTEXITCODE -eq 0)

Start-Process $address
Check 'an address opens the closed app, and its window shows' `
  (Wait-Until 60 { (Get-Running | Where-Object MainWindowHandle -ne 0).Count -eq 1 })
$first = (Get-Running)[0]
Start-Process $address
Start-Process $exe
Start-Sleep 5
Check 'a second start leaves only the first' ((Get-Running).Count -eq 1 -and (Get-Running)[0].Id -eq $first.Id)

[void]$first.CloseMainWindow()
Check 'it closes' (Wait-Until 20 { (Get-Running).Count -eq 0 })
Check 'it remembers its window' (Test-Path "$env:APPDATA\$id\.window-state.json")

Install '/S', '/UPDATE'
Check 'an update leaves the shortcut' ((Get-ShortcutId) -eq $id)
Check 'an update leaves the address' (Test-Path $opens)

Start-Process "$env:LOCALAPPDATA\$name\uninstall.exe" '/S' -Wait
Check 'uninstalling takes the app away' (Wait-Until 30 { -not (Test-Path $exe) })
Check 'and the address' (Wait-Until 30 { -not (Test-Path $opens) })
