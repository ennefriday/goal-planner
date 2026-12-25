# Installs the test app as a user would, and checks what Windows made of it. GitHub runs this after building the
# installer. Run it only on a computer that may lose its copy of "Goalwren Dev".
#
# Every check runs, also after one that failed. What failed is listed at the end, and then the script fails.
$ErrorActionPreference = 'Stop'
Set-Location "$PSScriptRoot/../src-tauri"

$id = 'app.goalwren.desktop.dev'
$name = 'Goalwren Dev'
$scheme = 'goalwren-dev'
$activator = '{2de55168-fd9c-43da-b42e-b2994881411d}'
$exe = "$env:LOCALAPPDATA\$name\goalwren-dev.exe"
$opens = "HKCU:\Software\Classes\$scheme\shell\open\command"
$address = "${scheme}://reminder/open/$('f' * 32)"
$failed = [System.Collections.Generic.List[string]]::new()

function Check([string]$what, [scriptblock]$isTrue) {
  $why = ''
  try { $ok = @(& $isTrue)[-1] -eq $true } catch { $ok = $false; $why = " ($_)" }
  Write-Host "$($ok ? 'OK  ' : 'FAIL') $what$why"
  if (-not $ok) { $failed.Add($what) }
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
  (Start-Process $setup.FullName -ArgumentList $options -Wait -PassThru).ExitCode -eq 0
}
function Get-Running { @(Get-Process goalwren-dev -ErrorAction SilentlyContinue) }
# By its title. The app also has helper windows that nobody sees but Windows calls visible, so a process's
# MainWindowHandle and CloseMainWindow can mean one of those.
Add-Type -Namespace Goalwren -Name Windows -MemberDefinition @'
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string kind, string title);
[DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr window);
[DllImport("user32.dll")] public static extern bool PostMessage(IntPtr window, uint message, IntPtr a, IntPtr b);
'@
function Get-Window { [Goalwren.Windows]::FindWindow([NullString]::Value, $name) }
function Get-Shortcut([string]$property) {
  $folder = (New-Object -ComObject Shell.Application).Namespace([Environment]::GetFolderPath('Programs'))
  $folder.ParseName("$name.lnk").ExtendedProperty("System.AppUserModel.$property")
}
# Runs one of the tests that are left out otherwise. Its output goes to the log, and only the outcome comes back.
function Test-Rust([string]$test) {
  cargo test --locked -p goalwren-reminders -- --ignored --nocapture --exact "on_windows::tests::$test" | Out-Host
  $LASTEXITCODE -eq 0
}
# Never fails. For telling a fault of ours from a machine that shows notifications to nobody.
function Show-Machine {
  Write-Host '---- This machine'
  try {
    Get-Service 'Wpn*' | ForEach-Object { Write-Host "  service $($_.Name): $($_.Status)" }
    $session = (Get-Process -Id $PID).SessionId
    Write-Host "  session $session, interactive $([Environment]::UserInteractive)"
    foreach ($process in 'explorer', 'ShellExperienceHost', 'ShellHost', 'StartMenuExperienceHost') {
      $found = @(Get-Process $process -ErrorAction SilentlyContinue)
      Write-Host "  $process`: $($found.Count) running, sessions $($found.SessionId -join ', ')"
    }
    foreach ($key in 'Software\Microsoft\Windows\CurrentVersion\PushNotifications',
      'Software\Policies\Microsoft\Windows\CurrentVersion\PushNotifications',
      "Software\Microsoft\Windows\CurrentVersion\Notifications\Settings\$id") {
      foreach ($root in 'HKCU:', 'HKLM:') {
        $values = Get-ItemProperty "$root\$key" -ErrorAction SilentlyContinue
        if ($values) {
          $said = $values.PSObject.Properties | Where-Object Name -notlike 'PS*' | ForEach-Object { "$($_.Name)=$($_.Value)" }
          Write-Host "  $root\$key`: $($said -join ', ')"
        }
      }
    }
  } catch { Write-Host "  $_" }
  Write-Host '----'
}

Check 'the installer ends well' { Install '/S' }
Check 'the app is there' { Test-Path $exe }
Check 'the Start menu shortcut carries its id' { (Get-Shortcut 'ID') -eq $id }
Check 'and a toast activator, so that reminders stay' {
  $found = Get-Shortcut 'ToastActivatorCLSID'
  Write-Host "  activator: $found"
  [guid]"$found" -eq [guid]$activator
}
Check 'its address opens it' { (Get-ItemProperty $opens).'(default)' -eq "`"$exe`" `"%1`"" }

Show-Machine
Check 'a reminder comes while the app is closed, and stays' { Test-Rust 'an_installed_app_reminds_while_it_is_closed' }
[void](Test-Rust 'report_on_ids_without_an_app')
Show-Machine

Check 'an address opens the closed app, and its window shows' {
  Start-Process $address
  Wait-Until 60 { [Goalwren.Windows]::IsWindowVisible((Get-Window)) }
}
Check 'a second start leaves only the first' {
  $first = (Get-Running)[0].Id
  Start-Process $address
  Start-Process $exe
  Start-Sleep 5
  $running = Get-Running
  $running.Count -eq 1 -and $running[0].Id -eq $first
}
Check 'it closes' {
  # What the X in the corner sends.
  $close = 0x0010
  if (-not [Goalwren.Windows]::PostMessage((Get-Window), $close, 0, 0)) { return $false }
  Wait-Until 20 { (Get-Running).Count -eq 0 }
}
Check 'it remembers its window' { Test-Path "$env:APPDATA\$id\.window-state.json" }

Check 'an update over it ends well' { Install '/S', '/UPDATE' }
Check 'an update leaves the shortcut its id' { (Get-Shortcut 'ID') -eq $id }
Check 'an update leaves it its activator' { [guid](Get-Shortcut 'ToastActivatorCLSID') -eq [guid]$activator }
Check 'an update leaves the address' { Test-Path $opens }

Check 'uninstalling takes the app away' {
  Start-Process "$env:LOCALAPPDATA\$name\uninstall.exe" '/S' -Wait
  Wait-Until 30 { -not (Test-Path $exe) }
}
Check 'and the address' { Wait-Until 30 { -not (Test-Path $opens) } }
Check 'and the shortcut, with its id and activator' {
  Wait-Until 30 { -not (Test-Path "$([Environment]::GetFolderPath('Programs'))\$name.lnk") }
}
[void](Test-Rust 'report_after_uninstalling')

if ($failed.Count -gt 0) {
  Write-Host "`n$($failed.Count) failed:"
  $failed | ForEach-Object { Write-Host "  $_" }
  exit 1
}
Write-Host "`nEverything is as it should be"
