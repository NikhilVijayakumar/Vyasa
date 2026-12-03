<#
.SYNOPSIS
  Build Vyasa for Windows (wrapper over scripts/build.py).

.EXAMPLE
  .\scripts\build_windows.ps1              # release: CLI + installer/unpacked app, into VYASA_BUILD_PATH (UI output in UI\dist)
  .\scripts\build_windows.ps1 -Dev         # dev build into VYASA_DEV_PATH; run <dev path>\Vyasa\run-ui.cmd
  .\scripts\build_windows.ps1 -Part cli    # only the CLI (cli | ui | all)
  .\scripts\build_windows.ps1 -BuildPath E:\Other
#>
param(
  [ValidateSet('all', 'cli', 'ui')][string]$Part = 'all',
  [string]$BuildPath,
  [switch]$Dev,
  [switch]$SkipDeps
)
$ErrorActionPreference = 'Stop'
$source = Split-Path -Parent $PSScriptRoot
$py = if (Test-Path (Join-Path $source 'CLI\venv\Scripts\python.exe')) { Join-Path $source 'CLI\venv\Scripts\python.exe' } else { 'python' }
$a = @((Join-Path $source 'scripts\build.py'), '--only', $Part)
if ($Dev) { $a += '--dev' }
if ($SkipDeps) { $a += '--skip-deps' }
if ($BuildPath) { $a += '--target', $BuildPath }
& $py @a; exit $LASTEXITCODE
