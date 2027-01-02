<#
 자동 실행 스크립트 (AI 없음). Windows 작업 스케줄러에 등록해 주기적으로 돌린다.
 하는 일 : inbox\approved 의 승인 문안 반영 -> 빌드 -> 시험 -> 감사 -> (pr 모드) 사이트가 저장소와 다르면 Pull Request 를 연다.
 하지 않는 일 : main 에 직접 올리기, 자동 병합, 증상 점검(const SYD)·안내 문구 변경, 게시 승인.
 토큰 : 이 파일에 적지 않는다. 환경변수 GITHUB_TOKEN -> scripts\set_token.ps1 로 저장한 암호화 파일 -> gh auth token 순서로 찾는다.
 사용 : powershell -NoProfile -ExecutionPolicy Bypass -File scripts\auto_run.ps1 [-Mode report|pr] [-DryRun] [-SkipLinks]
   report : 빌드·시험·감사만 하고 보고서를 남긴다(저장소에 아무것도 하지 않음).
   pr     : report 에 더해, 사이트가 저장소와 다르면 auto/날짜 브랜치로 PR 을 만든다. -DryRun 이면 만들지 않고 무엇을 할지만 보여 준다.
 종료 코드 : 0 정상(변경 없음 포함) / 1 단계 실패 / 2 준비 부족(node·토큰) / 5 보호 영역 변경 감지
#>
param(
  [ValidateSet('report','pr')][string]$Mode = 'pr',
  [switch]$DryRun,
  [switch]$SkipLinks
)
$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$Repo   = 'hyunjeongshin83/npcc-research-hub'   # 대상 저장소(공개 저장소라 적어도 된다)
$Branch = 'main'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
. (Join-Path $PSScriptRoot 'token_store.ps1')
New-Item -ItemType Directory -Force (Join-Path $root 'reports') | Out-Null
$stamp = Get-Date -Format 'yyyy-MM-dd_HHmm'
$logFile = Join-Path $root "reports\auto_$stamp.txt"
$script:lines = New-Object System.Collections.Generic.List[string]
function Log([string]$m) { $m = Hide-Secrets $m; $script:lines.Add($m); Write-Host $m }
function Save-Log { [IO.File]::WriteAllText($logFile, ($script:lines -join "`r`n"), (New-Object Text.UTF8Encoding($false))) }
function Find-Tool($names, $extra) {
  foreach ($n in $names) { $c = Get-Command $n -ErrorAction SilentlyContinue; if ($c) { return $c.Source } }
  foreach ($p in $extra) { if (Test-Path $p) { return $p } }
  return $null
}
function Run-Step([string]$name, [scriptblock]$cmd) {
  Log "== $name =="
  $out = (& $cmd 2>&1 | ForEach-Object { "$_" }) -join "`r`n"
  $code = $LASTEXITCODE
  if ($out) { Log ($out.TrimEnd()) }
  Log "-> exit $code"
  return $code
}

$lock = Join-Path $root 'reports\auto.lock'
if (Test-Path $lock) {
  $age = (Get-Date) - (Get-Item $lock).LastWriteTime
  if ($age.TotalHours -lt 3) { Log '다른 실행이 진행 중이라 건너뜁니다.'; Save-Log; exit 0 }
}
Set-Content -Path $lock -Value (Get-Date -Format s)
function Invoke-Main {
  Log ("Auto run $stamp  mode=$Mode  dryRun=$($DryRun.IsPresent)  repo=$Repo")
  $node = Find-Tool @('node') @('C:\Program Files\nodejs\node.exe')
  $npm  = Find-Tool @('npm.cmd','npm') @('C:\Program Files\nodejs\npm.cmd')
  if (-not $node) { Log 'node 를 찾지 못했습니다. Node.js 22.22 이상을 설치하세요.'; return 2 }

  if ($Mode -eq 'pr') {
    $tok = Resolve-Token
    if (-not $tok -and -not $DryRun) { Log '토큰이 없습니다. 먼저 scripts\set_token.ps1 을 실행하세요.'; return 2 }
    if ($tok) { $env:GITHUB_TOKEN = $tok }
    $env:GITHUB_REPO = $Repo; $env:GITHUB_BRANCH = $Branch
  }

  $fail = @()
  if (-not (Test-Path (Join-Path $root 'tests\node_modules'))) {
    if (-not $npm) { Log 'npm 을 찾지 못했습니다.'; return 2 }
    $c = Run-Step 'setup (npm install, tests)' { & $npm --prefix tests install --no-audit --no-fund }
    if ($c -ne 0) { $fail += 'setup' }
  }
  if ($fail.Count -eq 0) {
    $c = Run-Step 'news (data\news.json -> site)'      { & $node 'scripts\apply_news.js' };    if ($c -ne 0) { $fail += 'news' }
    $c = Run-Step 'content (papers/areas -> site)'     { & $node 'scripts\apply_content.js' }; if ($c -ne 0) { $fail += 'content' }
    $c = Run-Step 'build'                              { & $node 'scripts\build_site.js' };    if ($c -ne 0) { $fail += 'build' }
  }
  if ($fail.Count -eq 0) {
    $c = Run-Step 'tests (jsdom suites)' { & powershell -NoProfile -ExecutionPolicy Bypass -File 'scripts\run_tests.ps1' }; if ($c -ne 0) { $fail += 'tests' }
    $c = Run-Step 'audit (must-zero patterns)' { & $node 'scripts\audit_samples.js' '--strict' }; if ($c -ne 0) { $fail += 'audit' }
  }
  if (-not $SkipLinks -and $fail.Count -eq 0) {
    $c = Run-Step 'links (정보용: 403/429 는 봇 차단일 수 있음)' { & $node 'scripts\check_links.js' }
  }

  if ($fail.Count -gt 0) {
    Log ("FAILED: " + ($fail -join ', ') + '  -> 사이트를 올리지 않습니다.')
    Save-Log
    if ($Mode -eq 'pr' -and $tok -and -not $DryRun) { Run-Step 'open failure issue' { & $node 'scripts\auto_pr.js' "--fail-issue=$logFile" } | Out-Null }
    return 1
  }

  if ($Mode -eq 'pr') {
    $c = Run-Step 'stage (dist -> repo root files)' { & $node 'scripts\stage.js' }
    if ($c -ne 0) { Log 'FAILED: stage'; return 1 }
    $prArgs = @('scripts\auto_pr.js'); if ($DryRun) { $prArgs += '--dry' }
    $c = Run-Step 'pull request' { & $node @prArgs }
    if ($c -ne 0) { Log "FAILED: pull request (exit $c)"; return $c }
  } else {
    Log 'report 모드: 저장소에는 아무것도 하지 않았습니다.'
  }
  Log 'SUMMARY ok'
  return 0
}
$exitCode = 0
try { $exitCode = Invoke-Main }
finally {
  Remove-Item Env:GITHUB_TOKEN -ErrorAction SilentlyContinue
  Save-Log
  Remove-Item $lock -ErrorAction SilentlyContinue
}
exit $exitCode