# 작업 스케줄러에 자동 실행을 등록한다(현재 Windows 사용자, 로그인 중일 때 실행. PC 가 꺼져 있었다면 켜질 때 한 번 실행).
# 사용: powershell -NoProfile -ExecutionPolicy Bypass -File scripts\register_task.ps1 [-Mode report|pr] [-DayOfWeek Monday] [-Time 09:00]
#       powershell -NoProfile -ExecutionPolicy Bypass -File scripts\register_task.ps1 -Unregister
# 토큰은 scripts\set_token.ps1 로 먼저 저장해 두세요(pr 모드). 이 스크립트는 토큰을 다루지 않습니다.
param(
  [ValidateSet('report','pr')][string]$Mode = 'pr',
  [string]$DayOfWeek = 'Monday',
  [string]$Time = '09:00',
  [switch]$Unregister
)
$name = 'NPCC-Site-AutoRun'
if ($Unregister) { Unregister-ScheduledTask -TaskName $name -Confirm:$false -ErrorAction SilentlyContinue; Write-Host "작업 '$name' 을 삭제했습니다."; exit 0 }
. (Join-Path $PSScriptRoot 'token_store.ps1')
if ($Mode -eq 'pr' -and -not (Resolve-Token)) { Write-Host '경고: 저장된 토큰이 없습니다. 등록 후에도 scripts\set_token.ps1 을 실행해야 pr 모드가 동작합니다.' }
$root = Split-Path -Parent $PSScriptRoot
$script = Join-Path $PSScriptRoot 'auto_run.ps1'
$arg = '-NoProfile -ExecutionPolicy Bypass -File "' + $script + '" -Mode ' + $Mode
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arg -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek $DayOfWeek -At $Time
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 1)
Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings -Description 'NPCC site: build, test, audit and open a pull request when the site changed (never merges).' -Force | Out-Null
Write-Host ("등록했습니다: '{0}'  매주 {1} {2}  모드={3}" -f $name, $DayOfWeek, $Time, $Mode)
Write-Host '지금 한 번 시험하려면: Start-ScheduledTask -TaskName NPCC-Site-AutoRun   (결과: reports\auto_*.txt)'