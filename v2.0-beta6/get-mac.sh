#!/bin/bash
# Downloads the Woodshed 2.0 Beta 6 test version for Macs with Apple silicon, checks it, and puts it in Applications.
# An ordinary Woodshed.app is left alone.
main(){ set -e; set -o pipefail
B=https://raw.githubusercontent.com/RainbowSupport/woodshed/build-files/v2.0-beta6/mac-apple; N="Woodshed 2.0 Beta.app"; W=2769073293d232064b238816d88a7cb5e03806c041cf3b3a4af2ddce7f80e65c
[ "$(uname -s)" = Darwin ] || { echo "This is for Macs."; exit 1; }
[ "$(sysctl -n hw.optional.arm64 2>/dev/null)" = 1 ] || { echo "This version is for Macs with an M-series chip."; exit 1; }
if pgrep -f "/$N/Contents/MacOS/Woodshed" >/dev/null; then echo "Woodshed 2.0 Beta is open. Please quit it, then run this again."; exit 1; fi
D=/Applications; [ -w "$D" ] || { D="$HOME/Applications"; mkdir -p "$D"; }
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
for i in 0 1 2 3 4 5 6 7 8; do echo "Downloading part $((i+1)) of 9"; curl -fL --progress-bar --retry 3 -o "$T/p" "$B/p0$i"; cat "$T/p" >> "$T/w.zip"; rm "$T/p"; done
echo "Checking the download"; [ "$(shasum -a 256 "$T/w.zip" | cut -d' ' -f1)" = $W ] || { echo "The download is damaged. Please run this again."; exit 1; }
ditto -xk "$T/w.zip" "$T/app"; codesign --verify --deep --strict "$T/app/$N"
if [ -e "$D/$N" ]; then rm -rf "$D/$N"; fi; mv "$T/app/$N" "$D/$N"; echo "Done. Woodshed 2.0 Beta is in $D."; open -R "$D/$N" || true; }
main
