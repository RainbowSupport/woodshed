# Installs the released 1.0.2, updates it the way Woodshed does, and runs the self test with plugins.
$ProgressPreference='SilentlyContinue'; $D="$env:RUNNER_TEMP\Woodshed"; $here=(Get-Location).Path; New-Item -ItemType Directory -Force out | Out-Null
curl.exe -sfL --retry 3 -o "$env:RUNNER_TEMP\s.exe" https://github.com/RainbowSupport/woodshed/releases/download/v1.0.2/Woodshed-Setup.exe
Start-Process "$env:RUNNER_TEMP\s.exe" -ArgumentList '/S',"/D=$D" -Wait; "installed: $(Test-Path "$D\Woodshed.exe")"
function ver { (Get-ChildItem HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall | Get-ItemProperty | Where-Object DisplayName -like '*Woodshed*').DisplayVersion }
"before: $(ver)"; Start-Process "$here\win\Woodshed-Update.exe" -ArgumentList '/S',"/D=$D" -Wait; "after: $(ver)"
Get-Service Audiosrv,AudioEndpointBuilder | ForEach-Object { "$($_.Name) $($_.Status)" }; Start-Service Audiosrv -ErrorAction SilentlyContinue
$env:WOODSHED_SELFTEST="$here\out\self.json"; $env:WOODSHED_VST_DIRS="$here\win\vst3"; $env:WOODSHED_PROFILE="$env:RUNNER_TEMP\prof"
$p=Start-Process "$D\Woodshed.exe" -PassThru -RedirectStandardError out\err.txt -RedirectStandardOutput out\o.txt
if(-not $p.WaitForExit(400000)){ 'did not finish'; Stop-Process -Id $p.Id -Force }
Get-Content out\self.json.log; $s=Get-Content -Raw out\self.json; $s.Substring(0,[Math]::Min(7000,$s.Length)); Get-Content out\err.txt -Tail 6
if(Test-Path out\self.json.png){ Add-Type -AssemblyName System.Drawing; $i=[Drawing.Image]::FromFile("$here\out\self.json.png"); $i.Save("$here\out\s.jpg",[Drawing.Imaging.ImageFormat]::Jpeg); 'JPG out/self.png'; $b=[Convert]::ToBase64String([IO.File]::ReadAllBytes("$here\out\s.jpg")); for($k=0;$k -lt $b.Length;$k+=3000){$b.Substring($k,[Math]::Min(3000,$b.Length-$k))}; 'END' }
