# Puts the test installer together, installs it quietly, and starts the checks on the installed program.
$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; $T=$env:RUNNER_TEMP; $here=(Get-Location).Path; $out="$here\out"; New-Item -ItemType Directory -Force $out | Out-Null
if($args[2] -like 'up*'){ $env:OLD=$(if($args[2] -eq 'up'){'2.1.0'}else{'2.0.0'}); $tag=$(if($args[2] -eq 'up'){'v2.1'}else{'v2.0'}); curl.exe -sfL --retry 3 -o "$T\old.exe" https://github.com/RainbowSupport/woodshed/releases/download/$tag/Woodshed-Setup.exe; Start-Process "$T\old.exe" -ArgumentList '/S' -Wait; Start-Service Audiosrv -ErrorAction SilentlyContinue; $env:SHOT=$out; $env:FEED='https://raw.githubusercontent.com/RainbowSupport/woodshed/build-files/v2.1.1b/updates'; $x="$env:LOCALAPPDATA\Programs\Woodshed\Woodshed.exe"; node app6/up.mjs $x; $b=$LASTEXITCODE; Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Woodshed' | ForEach-Object { "listed as $($_.DisplayName) $($_.DisplayVersion)" }; exit $b }
$base="https://raw.githubusercontent.com/RainbowSupport/woodshed/build-files/$($args[0])/windows"
0..8 | ForEach-Object { curl.exe -sfL --retry 3 -o "$T\p$_" "$base/p0$_"; if($LASTEXITCODE){ throw "piece $_" } }
cmd /c "copy /b $((0..8 | ForEach-Object { "$T\p$_" }) -join '+') $T\s.exe" | Out-Null; $want=(curl.exe -sfL "$base/sha256").Trim(); $got=(Get-FileHash "$T\s.exe").Hash.ToLower(); "hash ok: $($want -eq $got)"; if($want -ne $got){ throw 'hash' }
Remove-Item "$T\p?"; Start-Process "$T\s.exe" -ArgumentList '/S' -Wait
$exe=(Get-ChildItem "$env:LOCALAPPDATA\Programs","$env:ProgramFiles" -Recurse -Filter Woodshed.exe -ErrorAction SilentlyContinue | Select-Object -First 1).FullName; "installed: $exe"
Start-Service Audiosrv -ErrorAction SilentlyContinue; $env:SHOT=$out; $env:SECS=$args[1]; $env:WAV="$here\app6\piano.wav"; $bad=0
if($args[2] -eq 'use'){ node app6/apptest.mjs $exe; $bad+=$LASTEXITCODE }
if($args[2] -eq 'mov'){ node app6/v21.mjs $exe; $bad+=$LASTEXITCODE; node app6/big.mjs $exe; $bad+=$LASTEXITCODE }
if($args[2] -eq 'new'){ foreach($f in 'eldir','elmk','eltone','elai'){ "--- $f"; node "app6/$f.mjs" $exe; $bad+=$LASTEXITCODE; Get-Process Woodshed,llama-server -ErrorAction SilentlyContinue | ForEach-Object { "left running: $($_.Name)" } ; Get-Process Woodshed -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2 } }
if($args[2] -eq 'bg'){ node app6/elbg.mjs $exe; $bad+=$LASTEXITCODE; Get-Process Woodshed -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2
  # A copy that waits in the background must not stop the installers, and runs again afterwards.
  $d="$env:APPDATA\Woodshed"; New-Item -ItemType Directory -Force "$d\shared\abcdefghijklmnop" | Out-Null; Set-Content "$d\stay.json" '{"on":true}'
  function N { @(Get-Process Woodshed -ErrorAction SilentlyContinue).Count }
  Start-Process $exe -ArgumentList '--background'; Start-Sleep 9; $n=N; "waiting in the background: $n processes"; if(!$n){$bad++}
  $w=Get-Date; $q=Start-Process "$T\s.exe" -ArgumentList '/S' -PassThru; $null=$q.WaitForExit(120000); "installed over it in $([int]((Get-Date)-$w).TotalSeconds) s"; Start-Sleep 8; $m=N; "running again after Setup: $m"; if(!$m -or !(Test-Path $exe)){ 'FAIL'; $bad++ }
  curl.exe -sfL --retry 3 -o "$T\u.exe" https://raw.githubusercontent.com/RainbowSupport/woodshed/build-files/v2.1.1b/updates/v2.1.1/Woodshed-Update.exe; $old=(Get-Process Woodshed).Id; $u=Start-Process "$T\u.exe" -PassThru; Start-Sleep 50; $now=(Get-Process Woodshed -ErrorAction SilentlyContinue).Id; $same=@($now | Where-Object { $old -contains $_ }).Count; "running again after Update: $(N), still the old ones: $same"; if(!(N) -or $same){ 'FAIL'; $bad++ }; Stop-Process $u -Force -ErrorAction SilentlyContinue; Get-Process Woodshed | Stop-Process -Force }
exit $bad
