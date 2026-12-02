# 토큰을 한 번 입력해 암호화 저장한다. 토큰은 화면에 표시되지 않고 파일·저장소·로그에 평문으로 남지 않는다.
# 사용: powershell -NoProfile -ExecutionPolicy Bypass -File scripts\set_token.ps1        (저장)
#       powershell -NoProfile -ExecutionPolicy Bypass -File scripts\set_token.ps1 -Remove (삭제)
param([string]$Repo = 'hyunjeongshin83/npcc-research-hub', [switch]$Remove)
. (Join-Path $PSScriptRoot 'token_store.ps1')
if ($Remove) { Remove-StoredToken; Write-Host '저장된 토큰을 지웠습니다.'; exit 0 }
Write-Host '새 fine-grained 토큰을 만드세요: GitHub > Settings > Developer settings > Personal access tokens > Fine-grained tokens'
Write-Host "  Repository access : Only select repositories -> $Repo 하나만"
Write-Host '  Permissions       : Contents = Read and write, Pull requests = Read and write, Issues = Read and write(선택)'
Write-Host '  Expiration        : 90일 이하 권장. 대화창·메일·메신저에 붙여넣었던 토큰은 쓰지 말고 폐기(Revoke)하세요.'
$sec = Read-Host '새 토큰을 붙여넣으세요(입력은 보이지 않습니다)' -AsSecureString
$plain = ConvertTo-PlainText $sec
if (-not $plain -or $plain.Length -lt 20) { Write-Host '토큰이 입력되지 않았습니다.'; exit 1 }
try {
  $h = @{ Authorization = ('Bearer ' + $plain); Accept = 'application/vnd.github+json'; 'X-GitHub-Api-Version' = '2022-11-28'; 'User-Agent' = 'npcc-site-auto' }
  $r = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo" -Headers $h -TimeoutSec 30
  Write-Host ('저장소 확인: {0}  (쓰기 권한: {1})' -f $r.full_name, $r.permissions.push)
  if (-not $r.permissions.push) { Write-Host '경고: 이 토큰으로는 쓸 수 없습니다. Contents: Read and write 권한을 확인하세요.' }
} catch {
  Write-Host ('토큰 확인 실패: ' + (Hide-Secrets $_.Exception.Message)); exit 1
} finally { $plain = $null }
Save-StoredToken $sec
Write-Host ('암호화해 저장했습니다(현재 Windows 사용자·이 PC 에서만 복호화됨): ' + (Get-TokenFile))