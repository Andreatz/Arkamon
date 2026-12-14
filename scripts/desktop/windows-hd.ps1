$ErrorActionPreference = 'Stop'
Set-Location "$PSScriptRoot\..\.."
node scripts/desktop/require-hd.mjs
if ($LASTEXITCODE) { throw 'Catalogo HD incompleto' }
npx.cmd --no-install tauri build --config src-tauri/tauri.hd.conf.json --no-bundle
if ($LASTEXITCODE) { throw 'Compilazione Windows fallita' }
$compiler = Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6\ISCC.exe'
if (!(Test-Path $compiler)) { $compiler = (Get-Command ISCC.exe).Source }
& $compiler /Q scripts/desktop/windows-hd.iss
if ($LASTEXITCODE) { throw 'Creazione installer HD fallita' }
