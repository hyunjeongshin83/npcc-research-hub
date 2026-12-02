# Windows runner for the jsdom suites (same suites as scripts/run_tests.js). Usage: powershell -ExecutionPolicy Bypass -File scripts\run_tests.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$node = (Get-Command node).Source
$html = Join-Path $root 'dist\index.html'
if (-not (Test-Path $html)) { Write-Host 'Run npm run build first.'; exit 1 }
if (-not (Test-Path (Join-Path $root 'tests\node_modules'))) { Write-Host 'Run npm run setup first.'; exit 1 }
$REAL = Join-Path $root 'data\substances_ext.json'; $FX = Join-Path $root 'tests\fx\ext.json'
$suites = @(
  @{n='t_sym';s='t_sym.js';r='run.js';e=@{}}, @{n='t_v15';s='t_v15.js';r='run.js';e=@{}}, @{n='t_name';s='t_name.js';r='run.js';e=@{}},
  @{n='t_junk (fetch ok)';s='t_junk.js';r='run.js';e=@{}}, @{n='t_junk (NOFETCH=1)';s='t_junk.js';r='run.js';e=@{NOFETCH='1'}},
  @{n='t_home2';s='t_home2.js';r='run.js';e=@{}}, @{n='t_menu';s='t_menu.js';r='run.js';e=@{}}, @{n='t_db';s='t_db.js';r='run.js';e=@{}}, @{n='t_roles';s='t_roles.js';r='run.js';e=@{}},
  @{n='t_real (real extended DB)';s='t_real.js';r='run_single_ext.js';e=@{EXTJSON=$REAL}}, @{n='t_ext (fixture DB)';s='t_ext.js';r='run_single_ext.js';e=@{EXTJSON=$FX}}
)
$tmp = Join-Path $root 'dist\_tests'; New-Item -ItemType Directory -Force $tmp | Out-Null
$allOk = $true; $summary = @()
foreach ($t in $suites) {
  foreach ($k in 'NOFETCH','EXTJSON') { Remove-Item "Env:$k" -ErrorAction SilentlyContinue }
  foreach ($k in $t.e.Keys) { Set-Item "Env:$k" $t.e[$k] }
  $safe = ($t.n -replace '[^A-Za-z0-9_]','_'); $so = Join-Path $tmp "$safe.json"; $se = Join-Path $tmp "$safe.err"
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $p = Start-Process -FilePath $node -ArgumentList @($t.r, $html, $t.s) -WorkingDirectory (Join-Path $root 'tests') -RedirectStandardOutput $so -RedirectStandardError $se -PassThru -NoNewWindow
  $status = 'ok'; if (-not $p.WaitForExit(300000)) { $status = 'TIMEOUT'; try { $p.Kill() } catch {} }
  $line = "$($t.n): $status $([int]$sw.Elapsed.TotalSeconds)s"; $good = $false
  try { $j = (Get-Content $so -Raw -Encoding UTF8) | ConvertFrom-Json; $line += " pass=$($j.passCount) fail=$($j.failCount) errors=$($j.errorCount)"
        if ($status -eq 'ok' -and $j.failCount -eq 0 -and $j.errorCount -eq 0 -and $j.passCount -gt 0 -and -not $j.testException) { $good = $true } else { $line += ' FAILS=' + (($j.fails | Select-Object -First 5) -join ' || ') + ' ' + $j.testException } }
  catch { $line += ' (no JSON output)' }
  if (-not $good) { $allOk = $false }; Write-Host (($(if ($good) {'PASS '} else {'FAIL '})) + $line); $summary += $line
}
foreach ($k in 'NOFETCH','EXTJSON') { Remove-Item "Env:$k" -ErrorAction SilentlyContinue }
$stamp = Join-Path $root 'dist\tests_passed.json'
if ($allOk) { $h = (Get-FileHash $html -Algorithm SHA256).Hash.ToLower(); [IO.File]::WriteAllText($stamp, (@{ sha256 = $h; at = (Get-Date).ToUniversalTime().ToString('o'); results = $summary } | ConvertTo-Json), (New-Object Text.UTF8Encoding($false))); Write-Host "`nALL PASSED -> dist\tests_passed.json written"; exit 0 }
else { Remove-Item $stamp -ErrorAction SilentlyContinue; Write-Host "`nTESTS FAILED -> do not publish"; exit 1 }