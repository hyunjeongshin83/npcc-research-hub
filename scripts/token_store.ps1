# 토큰 보관 도우미 (Windows DPAPI). 토큰 값은 이 파일에도, 저장소에도, 로그에도 적지 않는다.
# 저장 위치: %LOCALAPPDATA%\npcc-site\github_token.dpapi  (현재 Windows 사용자 + 이 PC 에서만 복호화 가능)
function Get-TokenFile {
  if ($env:NPCC_TOKEN_FILE) { return $env:NPCC_TOKEN_FILE }
  return (Join-Path $env:LOCALAPPDATA 'npcc-site\github_token.dpapi')
}
function ConvertTo-PlainText([Security.SecureString]$s) {
  $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
}
function Save-StoredToken([Security.SecureString]$s) {
  $f = Get-TokenFile
  New-Item -ItemType Directory -Force (Split-Path $f) | Out-Null
  ($s | ConvertFrom-SecureString) | Set-Content -Path $f -Encoding ASCII
}
function Get-StoredToken {
  $f = Get-TokenFile
  if (-not (Test-Path $f)) { return $null }
  try { $s = (Get-Content $f -Raw).Trim() | ConvertTo-SecureString; return (ConvertTo-PlainText $s) } catch { return $null }
}
function Remove-StoredToken { $f = Get-TokenFile; if (Test-Path $f) { Remove-Item $f -Force } }
# 우선순위: 환경변수 GITHUB_TOKEN -> 암호화 저장 파일 -> gh auth token
function Resolve-Token {
  $t = $env:GITHUB_TOKEN
  if ($t -and $t.Trim()) { return $t.Trim() }
  $t = Get-StoredToken
  if ($t) { return $t }
  $gh = Get-Command gh -ErrorAction SilentlyContinue
  if ($gh) { try { $t = (& gh auth token 2>$null); if ($t) { return ([string]$t).Trim() } } catch {} }
  return $null
}
# 로그·화면에 토큰이 섞여 나가지 않게 가린다
function Hide-Secrets([string]$s) {
  if ($null -eq $s) { return $s }
  return ($s -replace '(ghp_|gho_|ghs_|ghu_|ghr_|github_pat_)[A-Za-z0-9_]{10,}', '[REDACTED]')
}