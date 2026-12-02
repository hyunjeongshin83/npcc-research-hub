# AI 없이 도는 월간 점검. Windows 작업 스케줄러에 등록해 쓴다. 게시하지 않는다.
# 결과: reports\audit_YYYY-MM.txt   (빌드/시험/감사 중 하나라도 실패하면 종료 코드 1)
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
New-Item -ItemType Directory -Force (Join-Path $root 'reports') | Out-Null
$stamp = Get-Date -Format 'yyyy-MM'
$out = Join-Path $root "reports\audit_$stamp.txt"
$lines = @("Audit $stamp  " + (Get-Date -Format s))
$lines += "== build =="; $lines += (node scripts\build_site.js 2>&1 | Out-String).TrimEnd(); $b = $LASTEXITCODE
$lines += "== tests =="; $lines += (powershell -NoProfile -ExecutionPolicy Bypass -File scripts\run_tests.ps1 2>&1 | Out-String).TrimEnd(); $t = $LASTEXITCODE
$lines += "== audit =="; $lines += (node scripts\audit_samples.js --strict 2>&1 | Out-String).TrimEnd(); $a = $LASTEXITCODE
$lines += "== links (403/429 may only mean the site blocks bots) =="; $lines += (node scripts\check_links.js 2>&1 | Out-String).TrimEnd(); $l = $LASTEXITCODE
$lines += "SUMMARY build=$b tests=$t audit=$a links=$l"
[IO.File]::WriteAllText($out, ($lines -join "`r`n"), (New-Object Text.UTF8Encoding($false)))
if (($b + $t + $a) -ne 0) { exit 1 } else { exit 0 }