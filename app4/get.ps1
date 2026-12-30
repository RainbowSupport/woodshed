# Puts the test installer together, installs it quietly, and starts the checks on the installed program.
$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; $T=$env:RUNNER_TEMP; $here=(Get-Location).Path; $out="$here\out"; New-Item -ItemType Directory -Force $out | Out-Null
$base="https://raw.githubusercontent.com/RainbowSupport/woodshed/build-files/$($args[0])/windows"
0..8 | ForEach-Object { curl.exe -sfL --retry 3 -o "$T\p$_" "$base/p0$_"; if($LASTEXITCODE){ throw "piece $_" } }
cmd /c "copy /b $((0..8 | ForEach-Object { "$T\p$_" }) -join '+') $T\s.exe" | Out-Null; $want=(curl.exe -sfL "$base/sha256").Trim(); $got=(Get-FileHash "$T\s.exe").Hash.ToLower(); "hash ok: $($want -eq $got)"; if($want -ne $got){ throw 'hash' }
Remove-Item "$T\p?"; Start-Process "$T\s.exe" -ArgumentList '/S' -Wait
$exe=(Get-ChildItem "$env:LOCALAPPDATA\Programs","$env:ProgramFiles" -Recurse -Filter Woodshed.exe -ErrorAction SilentlyContinue | Select-Object -First 1).FullName; "installed: $exe"
Start-Service Audiosrv -ErrorAction SilentlyContinue; $env:SHOT=$out; $env:SECS=$args[1]; $env:WAV="$here\app4\piano.wav"; $bad=0
if($args[2] -eq 'use'){ node app4/apptest.mjs $exe; $bad+=$LASTEXITCODE }
if($args[2] -eq 'new'){ foreach($f in 'eldir','elmk','eltone','elai'){ "--- $f"; node "app4/$f.mjs" $exe; $bad+=$LASTEXITCODE; Get-Process Woodshed,llama-server -ErrorAction SilentlyContinue | ForEach-Object { "left running: $($_.Name)" } ; Get-Process Woodshed -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2 } }
if($args[2] -eq 'bg'){ node app4/elbg.mjs $exe; $bad+=$LASTEXITCODE; Get-Process Woodshed -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2
  # A copy that waits in the background must not stop the installer.
  $d=Join-Path $env:APPDATA 'Woodshed 2.0 Beta'; New-Item -ItemType Directory -Force $d | Out-Null; $d2=Get-ChildItem $env:APPDATA -Filter 'Woodshed*' | ForEach-Object FullName; "data folders: $d2"
  foreach($x in $d2){ Set-Content "$x\stay.json" '{"on":true}'; New-Item -ItemType Directory -Force "$x\shared\abcdefghijklmnop" | Out-Null }
  Start-Process $exe -ArgumentList '--background'; Start-Sleep 9; $n=@(Get-Process Woodshed -ErrorAction SilentlyContinue).Count; "waiting in the background: $n processes"; if(!$n){$bad++}
  $w=Get-Date; Start-Process "$T\s.exe" -ArgumentList '/S' -Wait; "installed over it in $([int]((Get-Date)-$w).TotalSeconds) s"; $m=@(Get-Process Woodshed -ErrorAction SilentlyContinue).Count; "left after install: $m"; if(!(Test-Path $exe)){ 'EXE GONE'; $bad++ } }
exit $bad
