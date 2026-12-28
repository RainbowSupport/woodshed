mkdir -p out; uname -m; [ $1 = apple ] && X=arm64 || X=x64; A=mac-$X; chmod +x bin/$A/*; for n in mda wt; do d=plug/$n.vst3/Contents/MacOS; mv $d/$n-$X $d/$n; rm $d/$n-*; done
(brew install --cask blackhole-2ch blackhole-16ch >/dev/null 2>&1; sudo killall coreaudiod) &
(for i in 0 1 2 3 4 5 6 7 8; do curl -sfL --retry 3 https://raw.githubusercontent.com/RainbowSupport/woodshed/build-files/v1.2.2/mac-$1/p0$i || exit 1; done > w.zip; shasum -a 256 w.zip; ditto -xk w.zip app; rm w.zip) &
echo "== plugins"; python3 plug.py $PWD/bin/$A/woodshed-vst 2>&1 | grep -v "^objc" | cut -c1-3000; wait
echo "== audio"; node live.js $PWD/bin/$A/liveaudio.node "BlackHole 2ch (Virtual)" "BlackHole 2ch" "BlackHole 16ch"
echo "== app"; W=app/Woodshed.app; codesign --verify --deep --strict $W && echo signature valid
export WOODSHED_SELFTEST=$PWD/out/self.json WOODSHED_VST_DIRS=$PWD/plug WOODSHED_SELFTEST_INPUT="BlackHole 2ch"; $W/Contents/MacOS/Woodshed > out/app.txt 2>&1 & P=$!
for i in $(seq 1 200); do sleep 1; kill -0 $P 2>/dev/null || break; grep -q "step window" out/self.json.log 2>/dev/null && [ ! -f out/window.png ] && sleep 1 && screencapture -x out/window.png; done; screencapture -x out/end.png; kill $P 2>/dev/null
cat out/self.json.log | cut -c1-300; cut -c1-6000 out/self.json; grep -v "XPC error\|gl_\|EGL" out/app.txt | tail -8 | cut -c1-300
ls ~/Library/Logs/DiagnosticReports | grep -i "woodshed\|electron"; for p in out/*.png; do sips -Z 1300 -s format jpeg -s formatOptions 45 $p --out p.jpg >/dev/null; echo "JPG $p"; base64 -i p.jpg | fold -w 3000; echo END; done
