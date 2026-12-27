mkdir -p out; sw_vers; uname -m
for i in 0 1 2 3 4 5 6 7 8; do curl -sfL --retry 3 -o p0$i https://raw.githubusercontent.com/RainbowSupport/woodshed/build-files/mac-$1/p0$i || exit 1; done; cat p0* > w.zip; rm p0*; ditto -xk w.zip app; rm w.zip; ls app
A=app/Woodshed.app; codesign --verify --deep --strict --verbose=2 $A 2>&1 | tail -5; du -sh $A
export WOODSHED_SELFTEST=$PWD/out/self; $A/Contents/MacOS/Woodshed > out/app.txt 2>&1 & P=$!
for i in $(seq 1 100); do sleep 1; kill -0 $P 2>/dev/null || break; [ $i = 25 ] && screencapture -x out/screen.png; done; kill $P 2>/dev/null; ls -l out; tail -c 1500 out/app.txt; for f in out/self*; do case $f in *.png) ;; *) echo "== $f"; head -c 6000 $f;; esac; done; ls ~/Library/Logs/DiagnosticReports 2>/dev/null; true
