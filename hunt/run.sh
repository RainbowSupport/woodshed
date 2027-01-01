B=https://raw.githubusercontent.com/RainbowSupport/woodshed/build-files/v2.1.0a
for i in 0 1 2 3 4 5 6 7 8; do curl -sfL --retry 3 $B/linux/p0$i || exit 9; done > w.deb; sudo apt-get update -qq; sudo apt-get install -y -qq ./w.deb pulseaudio >/dev/null 2>&1; rm w.deb; pulseaudio -D --exit-idle-time=-1; pactl load-module module-null-sink sink_name=main >/dev/null
for k in 0 1 2 3 4 5; do S=$(($1*20+$k*2)); [ $k = 0 ] && S=70; timeout 170 node hunt/vroom.mjs $S 60; pkill -f /opt/Woodshed; sleep 1; done; true
