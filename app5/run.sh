# What a person does: the one-line install, then the checks on the installed program.
P=$1; mkdir -p out; export SHOT=$PWD/out WAV=$PWD/app5/piano.wav SECS=60; curl -fsSL https://raw.githubusercontent.com/RainbowSupport/woodshed/build-files/v2.0-beta6/get-mac.sh | bash 2>&1 | grep -v "#" | tail -5
A="/Applications/Woodshed 2.0 Beta.app"; X="$A/Contents/MacOS/Woodshed"; codesign --verify --deep --strict "$A" && echo "ok   signature"; xattr "$A" | tr '\n' ' '; bad=0
run(){ echo "--- $1"; node app5/$1.mjs "$X" || bad=1; pgrep -fl "Woodshed|llama" | head -3 | sed 's/^/left running: /'; pkill -f "Woodshed 2.0 Beta.app"; pkill llama-server; sleep 2; }
case $P in use) run apptest;; new) run eldir; run elmk; run eltone;; ai) run elai;; bg) run elbg
 open "$A"; sleep 14; pgrep -f "$X" >/dev/null && echo "ok   opens like a person opens it" || { echo "FAIL opens"; bad=1; }; screencapture -x out/open.png; ls ~/Library/Application\ Support | grep -i woodshed; osascript -e 'quit app "Woodshed 2.0 Beta"' 2>&1|tail -1; sleep 6; pgrep -f "$X" >/dev/null && echo "FAIL quits" || echo "ok   quits";; esac
ls ~/Library/Logs/DiagnosticReports 2>/dev/null | grep -i "woodshed\|electron\|llama"
for p in out/{ai3,open,qx,mkplug}.png; do [ -f $p ] || continue; sips -Z 1300 -s format jpeg -s formatOptions 45 $p --out p.jpg >/dev/null; echo "JPG $p"; base64 -i p.jpg | fold -w 3000; echo END; done; exit $bad
