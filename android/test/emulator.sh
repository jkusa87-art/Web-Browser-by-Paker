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
for n in 1 2 3 4 5 6; do adb install -r -g /tmp/test.apk >/dev/null 2>&1 && break; echo "emulator jeszcze niegotowy ($n)"; sleep 15; done; adb shell pm path $pkg || { echo '✗ instalacja'; exit 1; }; adb logcat -c; adb shell am start -W -n $pkg/.MainActivity | grep TotalTime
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
# hasła: zapis po zalogowaniu, blokada po zgaszeniu ekranu, odblokowanie i wypełnienie
mkdir -p /tmp/www; cat > /tmp/www/login.html <<'H'
<!doctype html><meta name=viewport content="width=device-width"><title>Logowanie</title><style>input,button{display:block;font-size:24px;margin:20px;width:80%}</style><form action="/moje.html"><input name=user autocomplete=username aria-label="poleuser"><input type=password name=pw autocomplete=current-password aria-label="polepass"><button>Zaloguj</button></form><script>document.querySelector('[type=password]').addEventListener('change',function(){if(this.value.length===14&&location.hash==='#2')location='/wypelnione.html'})</script>
H
echo '<title>Moje</title>zalogowano' > /tmp/www/moje.html; echo '<title>OK</title>wypelnione' > /tmp/www/wypelnione.html; 
at() { adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb shell cat /sdcard/u.xml | tr '>' '\n' | grep -E "(text|content-desc|hint)=\"$1\"" | sed -n "${2:-1}p" | sed -E 's/.*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/' | awk '{print int(($1+$3)/2), int(($2+$4)/2)}'; }
tapt() { for n in 1 2 3 4 5 6 7 8; do p=$(at "$1" "${2:-1}"); [[ -n "$p" ]] && { adb shell input tap $p; sleep 1; return 0; }; sleep 2; done; echo "  nie widać: $1"; adb shell cat /sdcard/u.xml | grep -oE '(text|content-desc)="[^"]+"' | head -40 | tr '\n' ' '; echo; return 1; }
go http://localhost:8099/login.html; want 'formularz logowania rozpoznany' 'formularz: login' 20; sleep 2; adb shell input tap 470 472; sleep 2; adb shell input text aaa; adb shell input tap 470 623; sleep 2; adb shell input text Tajne-Haslo-77; shot haslo-wpisane; adb shell input keyevent 66; want 'logowanie wysłane' 'gotowa: true http://localhost:8099/moje' 15; sleep 5; shot haslo-pytanie; tapt Zapisz; sleep 1; shot haslo-glowne
adb shell input text glowne-haslo-1; adb shell input keyevent 61; adb shell input text glowne-haslo-1; adb shell input keyevent 66; sleep 5; shot haslo-zapisane; want 'hasło zaszyfrowane w pliku' 'sejf: zapisany' 10
adb shell input keyevent 26; sleep 2; adb shell input keyevent 224; adb shell wm dismiss-keyguard; adb shell input keyevent 82; sleep 2; want 'blokada po zgaszeniu ekranu' 'sejf: zablokowany' 5
go 'http://localhost:8099/login.html#2'; sleep 6; tapt Hasła; sleep 1; shot haslo-odblokuj; adb shell input text glowne-haslo-1; adb shell input keyevent 66; sleep 4; shot haslo-wybor; tapt aaa; want 'hasło wypełnione po wybraniu' 'gotowa: true http://localhost:8099/wypelnione' 15; sleep 1; shot haslo-wypelnione
# usypianie: przesuwamy zegar o 40 minut, karta w tle oddaje pamięć i wraca po dotknięciu
echo '<!doctype html><meta name=viewport content="width=device-width"><title>Dluga</title><body style="height:9000px;background:linear-gradient(#fff,#06c)"><h1>poczatek</h1><h1 style="position:absolute;top:2500px">srodek</h1>' > /tmp/www/dluga.html
adb root >/dev/null 2>&1; adb wait-for-device; sleep 3; adb reverse tcp:8099 tcp:8099 >/dev/null
go http://localhost:8099/dluga.html; want 'długa strona wczytana' 'gotowa: true http://localhost:8099/dluga' 20; adb shell input swipe 540 1800 540 600 300; adb shell input swipe 540 1800 540 600 300; sleep 4; shot przed-snem; go http://localhost:8099/dotkniete.html; sleep 3
t=$(adb shell date +%s); adb shell settings put global auto_time 0; adb shell date "@$((t + 2400))" >/dev/null; want 'karta w tle uśpiona' 'karta uśpiona: http://localhost:8099/dluga' 100; sleep 2; shot uspiona; tapt Dluga || adb shell input tap 100 170; want 'karta obudzona' 'karta obudzona' 10; sleep 4; shot obudzona
adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 1; sleep 4; shot poziomo
# telewizor: kulka na środku, OK klika, brzeg ekranu i kanały przewijają, Menu otwiera menu programu
printf '<!doctype html><meta name=viewport content="width=device-width"><title>Kulka</title><style>a{display:block;height:85vh;background:#cde;font-size:40px}</style><a href="/kulka2.html">Duży odnośnik</a><p style="height:3000px">tekst</p>' > /tmp/www/kulka.html
printf '<!doctype html><meta name=viewport content="width=device-width"><title>K2</title><p style="height:6000px;background:linear-gradient(red,blue)">x</p><script>let n=0;onscroll=()=>{if(scrollY>250&&!n++)location="/kulka3.html"}</script>' > /tmp/www/kulka2.html
sed 's/kulka3/kulka4/;s/K2/K3/' /tmp/www/kulka2.html > /tmp/www/kulka3.html; echo '<!doctype html><meta name=viewport content="width=device-width"><title>K4</title><input style="font-size:40px;width:95vw;height:80vh" oninput="document.title=value">' > /tmp/www/kulka4.html
key() { for k in "$@"; do adb shell input keyevent "$k"; sleep 1; done; }
adb shell am force-stop $pkg; adb logcat -c; adb shell am start -W -n $pkg/.MainActivity --ez tv true >/dev/null; want 'start na telewizorze' 'type":"ready' 30; sleep 3; shot kulka-start
# klawiatura z literami: OK z pilota naprawdę wpisuje (klawiatura systemowa go nie zabiera)
tapt 'http://localhost:8099/[a-z0-9]*.html'; sleep 2; shot litery-otwarte; key 23 22 23 20 23; sleep 1; shot litery; adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; if adb shell cat /sdcard/u.xml | grep -qE 'htmlas[zx]'; then echo '✓ litery z pilota wpisane'; else echo '✗ litery z pilota'; adb shell cat /sdcard/u.xml | grep -oE 'text="[^"]+"' | head -20 | tr '\n' ' '; fail=1; fi; key 4 4
go http://localhost:8099/kulka.html; want 'strona dla kulki' 'gotowa: true http://localhost:8099/kulka.html' 20; sleep 3
key 22 20; shot kulka-strona; key 23; want 'OK klika w odnośnik' 'gotowa: true http://localhost:8099/kulka2' 10; sleep 2
key 167; want 'kanał w dół przewija' 'gotowa: true http://localhost:8099/kulka3' 10; sleep 2
adb shell input keyevent $(printf '20 %.0s' $(seq 60)); want 'brzeg ekranu przewija' 'gotowa: true http://localhost:8099/kulka4' 15; sleep 2; shot kulka-dol
adb shell input keyevent $(printf '19 %.0s' $(seq 12)); key 23; sleep 2; shot kulka-pole; key 4
adb shell input keyevent $(printf '19 %.0s' $(seq 60)); sleep 1; shot kulka-pasek; key 82; shot kulka-menu
 adb shell settings put system user_rotation 0
adb shell input keyevent BACK; sleep 2; adb shell am force-stop $pkg; adb logcat -c; adb shell am start -W -n $pkg/.MainActivity >/dev/null; want 'karty przywrócone' 'gotowa: (true|false) https?://' 40; sleep 3; shot powrot
log | grep -E "okno:|polecenie|Exception" | head -20; adb logcat -d -b crash | grep -A25 "Process: $pkg" | head -60 && { echo '✗ awaria programu'; fail=1; }
log | grep -v lists | tail -30 | cut -c1-200; exit $fail
