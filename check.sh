mkdir -p out df; uname -m; [ $1 = apple ] && A=mac-arm64 || A=mac-x64; chmod +x bin/$A/*
curl -sfL -o df.dmg https://github.com/michaelwillis/dragonfly-reverb/releases/download/3.2.10/dragonfly-reverb-3.2.10-macos-universal.dmg; hdiutil attach -nobrowse -mountpoint /tmp/df df.dmg | tail -1; ls /tmp/df; for p in $(find /tmp/df -name "*.pkg"); do pkgutil --expand-full $p df/$(basename $p); done; find /tmp/df -name "*.vst3" -maxdepth 3 -exec cp -R {} df/ \;; find df -name "*.vst3" | head
[ $1 = apple ] || rm -r plug/mda.vst3
echo "== plugins"; python3 plug.py $PWD/bin/$A/woodshed-vst 2>&1 | grep -v "^objc" | cut -c1-3000
echo "== audio"; (brew install --cask blackhole-2ch blackhole-16ch 2>&1 | tail -2; sudo killall coreaudiod; sleep 4); system_profiler SPAudioDataType | grep -v "^$" | head -40
node live.js $PWD/bin/$A/liveaudio.node "BlackHole 2ch (Virtual)" "BlackHole 2ch" "BlackHole 16ch"
ls ~/Library/Logs/DiagnosticReports | grep -i woodshed; for p in out/*.png; do sips -Z 1300 -s format jpeg -s formatOptions 45 $p --out p.jpg >/dev/null; echo "JPG $p"; base64 -i p.jpg | fold -w 3000; echo END; done
