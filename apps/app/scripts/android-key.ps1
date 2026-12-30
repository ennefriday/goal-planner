# Runs the lines of docs/setup/android.md, step 2, as the owner would paste them, with a password that is thrown away.
# Then Java, which signs the app, has to be able to read the key. Only for GitHub's Windows machine.
$ErrorActionPreference = 'Stop'
$file = "$HOME\goalwren-android.pfx"
if (Test-Path $file) { throw "There is a key here already. This is only for a machine without one." }

$guide = Get-Content "$PSScriptRoot/../../../docs/setup/android.md" -Raw -Encoding UTF8
if ($guide -notmatch '(?s)```powershell\r?\n(\s+& \{.*?\n\s+\})\r?\n') { throw 'The guide has no such lines' }
$lines = $Matches[1]

$password = 'thrownAwayAfterThis42'
# What the owner types, and the window that opens at the end.
function Read-Host { ConvertTo-SecureString $password -AsPlainText -Force }
function explorer { }

try {
  $said = (Invoke-Expression $lines) -join "`n"
  Write-Host $said
  if ($said -notmatch 'fine to share: ([0-9a-f]{64})$') { throw 'It gave no fingerprint' }
  $fingerprint = $Matches[1]

  $listed = (& "$env:JAVA_HOME\bin\keytool.exe" -list -v -storetype PKCS12 -keystore $file -storepass $password) -join "`n"
  if ($LASTEXITCODE -ne 0) { throw "Java can't read it: $listed" }
  if (([regex]::Matches($listed, 'PrivateKeyEntry')).Count -ne 1) { throw 'It does not hold exactly one key' }
  if ($listed -notmatch 'SHA256: ([0-9A-F:]{95})') { throw 'Java names no fingerprint' }
  if ($Matches[1].Replace(':', '').ToLower() -ne $fingerprint) { throw 'Java names another fingerprint' }
  if ($listed -notmatch '4096-bit RSA') { throw 'The key is another kind' }
  if (Get-ChildItem Cert:\CurrentUser\My | Where-Object Subject -eq 'CN=Goalwren') { throw 'Windows kept a copy' }
  Write-Host 'The lines of the guide make a key that Java can sign with'
} finally {
  Remove-Item $file -ErrorAction SilentlyContinue
}
