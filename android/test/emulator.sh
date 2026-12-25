#!/usr/bin/env bash
# Prawdziwy APK na emulatorze: start, blokada reklam, zatrzymanie strony oszusta, osobny Facebook, pobieranie, obrót.
set -uo pipefail
pkg=io.github.jkusa87art.webbrowser; fail=0
shot() { adb exec-out screencap -p > /tmp/s.png; convert /tmp/s.png -resize 300x -quality 45 /tmp/s.jpg; echo "OBRAZ $1 $(base64 -w0 /tmp/s.jpg)"; }
log() { adb logcat -d -s PakerWeb:V | sed 's/^.*PakerWeb *: *//'; }
want() { for n in $(seq 1 "${3:-30}"); do if log | grep -Eq "$2"; then echo "✓ $1"; return 0; fi; sleep 2; done; echo "✗ $1"; fail=1; return 1; }
maybe() { local f=$fail; want "$@" || { echo '  (strona z internetu: tylko informacja)'; log | tail -4 | cut -c1-200; fail=$f; }; }
go() { adb shell am start -a android.intent.action.VIEW -d "'$1'" -n $pkg/.MainActivity >/dev/null; }
command -v convert >/dev/null || sudo apt-get install -y -qq imagemagick >/dev/null
adb install -r -g /tmp/test.apk >/dev/null; adb logcat -c; adb shell am start -W -n $pkg/.MainActivity | grep TotalTime
want 'uBlock Origin działa' 'uBlock [0-9]'; want 'strażnik działa' 'type":"ready' ; sleep 3; shot start
want 'listy ostrzeżeń pobrane' 'pelne' 60; log | grep 'lists' | head -5; adb logcat -d | grep -iE 'GeckoConsole|JavaScript Error' | grep -v 'uBlock' | head -8 | cut -c1-300
# dotyk: zaraz po starcie, zanim ktokolwiek otworzy menu
mkdir -p /tmp/www; echo '<!doctype html><meta name=viewport content="width=device-width"><title>Dotyk</title><a href="/dotkniete.html" style="position:fixed;inset:0;display:grid;place-items:center;font-size:40px">dotknij</a>' > /tmp/www/dotyk.html; echo '<!doctype html><title>OK</title>dziala' > /tmp/www/dotkniete.html
(cd /tmp/www && exec python3 -m http.server 8099 >/dev/null 2>&1) & web=$!; trap 'kill $web 2>/dev/null' EXIT; sleep 1; adb reverse tcp:8099 tcp:8099
go http://localhost:8099/dotyk.html; want 'strona do dotknięcia wczytana' 'gotowa: true http://localhost:8099/dotyk' 20; sleep 3; adb shell input tap 540 1300; want 'dotknięcie strony działa' 'gotowa: true http://localhost:8099/dotkniete' 10; shot dotyk
go https://www.onet.pl/; maybe 'Onet wczytany' 'gotowa: true https://www.onet' 40; sleep 12; shot onet; adb shell input tap 876 318; sleep 5; shot tarcza; adb shell input keyevent BACK; sleep 1; adb shell input tap 1010 318; sleep 2; shot menu; adb shell input keyevent BACK; sleep 1
go https://olx.pl-dostawa.example.com/; want 'podrobiona strona zatrzymana' 'gotowa: true moz-extension.*stop.html' 20; sleep 2; shot oszustwo
go https://www.facebook.com/; maybe 'Facebook wczytany' 'gotowa: true https://(www|m).facebook' 40; sleep 6; shot facebook
go "https://www.google.com/search?q=psy"; maybe 'Google wczytany' 'gotowa: true https://www.google' 30; sleep 3; shot google
go https://adblock-tester.com/; maybe 'Test blokady wczytany' 'gotowa: true https://adblock-tester' 40; sleep 25; shot test-blokady
go "https://www.youtube.com/watch?v=aqz-KE-bpKQ"; maybe 'YouTube wczytany' 'gotowa: true https://(m|www).youtube' 40; sleep 12; shot youtube
go https://github.com/jkusa87-art/Web-Browser-by-Paker/releases/download/v0.13.0/SHA256SUMS.txt; want 'pobieranie' 'pobrano: true SHA256SUMS.txt' 30; adb shell ls "/sdcard/Download/Paker/*/" ; sleep 2; shot pobrane
adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 1; sleep 4; shot poziomo; adb shell settings put system user_rotation 0
adb shell input keyevent BACK; sleep 2; adb shell am force-stop $pkg; adb logcat -c; adb shell am start -W -n $pkg/.MainActivity >/dev/null; want 'karty przywrócone' 'gotowa: (true|false) https?://' 40; sleep 3; shot powrot
log | grep -E "okno:|polecenie|Exception" | head -20; adb logcat -d -b crash | grep -A25 "Process: $pkg" | head -60 && { echo '✗ awaria programu'; fail=1; }
log | grep -v lists | tail -30 | cut -c1-200; exit $fail
