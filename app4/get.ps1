# Puts the test installer together, installs it quietly, and starts the checks on the installed program.
$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; $T=$env:RUNNER_TEMP; $here=(Get-Location).Path; $out="$here\out"; New-Item -ItemType Directory -Force $out | Out-Null
$base="https://raw.githubusercontent.com/RainbowSupport/woodshed/build-files/$($args[0])/windows"
0..8 | ForEach-Object { curl.exe -sfL --retry 3 -o "$T\p$_" "$base/p0$_"; if($LASTEXITCODE){ throw "piece $_" } }
cmd /c "copy /b $((0..8 | ForEach-Object { "$T\p$_" }) -join '+') $T\s.exe" | Out-Null; $want=(curl.exe -sfL "$base/sha256").Trim(); $got=(Get-FileHash "$T\s.exe").Hash.ToLower(); "hash ok: $($want -eq $got)"; if($want -ne $got){ throw 'hash' }
Remove-Item "$T\p?"; Start-Process "$T\s.exe" -ArgumentList '/S' -Wait
$exe=(Get-ChildItem "$env:LOCALAPPDATA\Programs","$env:ProgramFiles" -Recurse -Filter Woodshed.exe -ErrorAction SilentlyContinue | Select-Object -First 1).FullName; "installed: $exe"
Start-Service Audiosrv -ErrorAction SilentlyContinue; $env:SHOT=$out; $env:SECS=$args[1]; node app4/apptest.mjs $exe; exit $LASTEXITCODE
