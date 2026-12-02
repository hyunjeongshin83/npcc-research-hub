param([string]$Html,[string]$Tag,[string]$Scenarios,[string]$Browser='edge')
$ws=(Get-Location).Path
$node=(Get-Command node).Source
$bd=Join-Path $ws 'dl_check\browser'; $so=Join-Path $bd 'shots2'
Remove-Item (Join-Path $bd 'server.ready') -ErrorAction SilentlyContinue
$exe= if($Browser -eq 'edge'){'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'} else {'C:\Program Files\Google\Chrome\Application\chrome.exe'}
$log=@()
$srv=Start-Process -FilePath $node -ArgumentList @((Join-Path $bd 'server2.js'),$ws,$Html,'8765') -PassThru -NoNewWindow -RedirectStandardOutput (Join-Path $bd 'srv.out') -RedirectStandardError (Join-Path $bd 'srv.err')
$t0=Get-Date; while(-not (Test-Path (Join-Path $bd 'server.ready')) -and ((Get-Date)-$t0).TotalSeconds -lt 20){ Start-Sleep -Milliseconds 300 }
$log+=("server ready: "+(Test-Path (Join-Path $bd 'server.ready')))
foreach($spec in ($Scenarios -split ',')){
  $a=$spec -split ':'   # name:width:height:dpr
  $name=$a[0]; $w=$a[1]; $h=$a[2]; $dpr=$a[3]
  $png=Join-Path $so ("{0}_{1}_{2}.png" -f $Tag,$name,$w)
  Remove-Item $png -ErrorAction SilentlyContinue
  $la=Join-Path $bd ("localapp_"+$Tag); New-Item -ItemType Directory -Force $la | Out-Null
  $prof=Join-Path $bd ("prof_"+$Tag+"_"+$name+"_"+$w); if(Test-Path $prof){ Remove-Item $prof -Recurse -Force -ErrorAction SilentlyContinue }
  $url="http://127.0.0.1:8765/m?sc=$name&w=$w&h=$h"; $ww=[Math]::Max([int]$w,500)
  $args=@('--headless=new','--no-sandbox','--disable-gpu','--disable-extensions','--no-first-run','--disable-breakpad','--disable-crash-reporter',("--user-data-dir="+$prof),("--screenshot="+$png),("--window-size=$ww,$h"),("--force-device-scale-factor=$dpr"),'--virtual-time-budget=60000','--run-all-compositor-stages-before-draw',$url)
  $br=Start-Process -FilePath $exe -ArgumentList $args -PassThru -RedirectStandardOutput (Join-Path $bd 'br.out') -RedirectStandardError (Join-Path $bd 'br.err')
  $done=$br.WaitForExit(150000)
  if(-not $done){ $log+=("$name TIMEOUT"); & taskkill /PID $br.Id /T /F | Out-Null }
  $log+=("{0}: exit={1} png={2} size={3}" -f $name,$done,(Test-Path $png),$(if(Test-Path $png){(Get-Item $png).Length}else{0}))
}
try{ Stop-Process -Id $srv.Id -Force -ErrorAction SilentlyContinue }catch{}
$log | Out-File -Encoding utf8 (Join-Path $bd ($Tag+'_shots_run.txt'))