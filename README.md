<p align="center"><img src="desktop/build/icon.png" width="128" alt=""></p>

# Bezpieczna Przeglądarka by Paker (wersja testowa)

🇵🇱 Polski | [🇬🇧 English](README.en.md)

**Mniej reklam, mniej oszustw.** Przeglądarka na silniku Chromium z wbudowaną blokadą reklam. Bez konta.

| System | Plik |
|---|---|
| **Windows 10 i 11** | [`Web-Browser-Windows.exe`](https://github.com/jkusa87-art/Web-Browser-by-Paker/releases/latest/download/Web-Browser-Windows.exe) |
| **Linux** | [`Web-Browser-Linux.AppImage`](https://github.com/jkusa87-art/Web-Browser-by-Paker/releases/latest/download/Web-Browser-Linux.AppImage) |
| **Android 8 i nowszy** | [`Web-Browser-Android.apk`](https://github.com/jkusa87-art/Web-Browser-by-Paker/releases/latest/download/Web-Browser-Android.apk) |

Windows może pokazać ostrzeżenie SmartScreen, bo pliki nie mają płatnego podpisu cyfrowego. Sumy kontrolne: `SHA256SUMS.txt` przy wydaniu.

## Co potrafi
- blokuje reklamy i skrypty śledzące otwartym silnikiem adblock-rust, z którego korzysta też Brave, z listami uBlock Origin, EasyList, Brave, AdGuard i polskimi (odświeżane same), z licznikiem i wyłącznikiem dla pojedynczej strony,
- **chroni przed oszustwami:** zatrzymuje strony z listy CERT Polska i list oszustów, rozpoznaje podrobione OLX, Allegro, InPost, banki i urzędy, fałszywe inwestycje, fałszywą pomoc techniczną i „fałszywą CAPTCHĘ”, a polecenie podrzucone do schowka usuwa,
- **pilnuje Facebooka i komunikatorów:** ukrywa reklamy na Facebooku i Instagramie, zakrywa wpisy wyglądające na fałszywe inwestycje, ostrzega przy prośbach o BLIK i pieniądze (Messenger, WhatsApp, Telegram, OLX, Vinted) i zatrzymuje wysłanie kodu BLIK, dopóki go nie potwierdzisz,
- **utrudnia kradzież sesji:** ostrzega przed programami od nieznanego wydawcy, nie pozwala czytać ciasteczek przez port debugowania i ma sejf logowania zaszyfrowany hasłem,
- **ogranicza śledzenie:** Facebook, Instagram i Messenger działają w osobnej sesji, ciasteczka z obcych stron są blokowane, zapytania DNS szyfrowane (Quad9, Cloudflare albo AdGuard), a strony nie poznają adresów w sieci domowej przez WebRTC,
- **menedżer haseł:** zaszyfrowany hasłem głównym plik tylko na Twoim komputerze, wypełnianie po kliknięciu i tylko na właściwej stronie (podrobiona strona hasła nie dostanie), silne hasła jednym kliknięciem, import z Chrome, Edge, Brave, Firefoksa, Bitwarden i KeePassXC, sprawdzanie słabych, powtórzonych i wykradzionych haseł,
- **tryb rodzinny z hasłem rodzica:** blokuje pornografię, drastyczne nagrania i hazard, włącza bezpieczne wyszukiwanie i ograniczony YouTube,
- usuwa z linków parametry śledzące (np. `fbclid`, `gclid`) i wysyła stronom sygnał „nie sprzedawaj moich danych” (GPC),
- sama odrzuca zbędne pliki cookie w okienkach zgody (można to zmienić),
- karty, zakładki, historia, pobieranie, tryb prywatny, szukanie na stronie, drukowanie i zapis do PDF,
- 14 języków, tryb jasny, ciemny i jak w systemie.

## Usypianie kart
Karta nieużywana przez 30 minut (na słabszym sprzęcie przez 10) oddaje pamięć i budzi się po kliknięciu w tym samym miejscu. Nie zasypia karta z muzyką, rozmową, pobieraniem ani niewysłanym tekstem. Czas ustawia się w Ustawieniach.

- **Strona startowa**: własne skróty do stron i tło do wyboru, także własne zdjęcie.

## Wersja przenośna i starsze systemy
- **Przenośna** (`Web-Browser-Portable.zip`): bez instalacji, zakładki, hasła, ustawienia i pobrane pliki zostają w folderze programu.
- **Starsze systemy** (`Web-Browser-Old-Windows.exe` i wersja przenośna): Windows 7, 8 i 8.1, także 32-bit; Windows XP SP3 i Vista na próbę. Działa na nieoficjalnym silniku [electron-legacy](https://github.com/Alex313031/electron-legacy). Stary Windows nie dostaje już poprawek bezpieczeństwa, więc do banku loguj się na nowszym urządzeniu.

## Wersja na Androida
Ma silnik Firefoksa (GeckoView) i wbudowany uBlock Origin, a do tego te same ostrzeżenia przed oszustwami, osobny Facebook, szyfrowany DNS, tryb rodzinny, zakładki, historię, karty prywatne i pobieranie. Ma też własny menedżer haseł, taki sam jak na komputerze, z odblokowaniem odciskiem palca. Hasła z komputera i telefonu nie łączą się same: przenosi się je plikiem CSV. Zamiast niego można używać menedżera z telefonu (np. Google albo Bitwarden).

## Czego jeszcze nie ma
- synchronizacji między urządzeniami i importu zakładek,
- rozszerzeń,
- filmów z zabezpieczeniem DRM (Netflix, Disney+, HBO Max, Prime Video),
- ochrony Google Safe Browsing (są za to listy CERT Polska i HaGeZi oraz własne rozpoznawanie oszustw).

Żadna ochrona nie jest pełna: nowe oszustwo może przejść, a wirus uruchomiony na komputerze może odczytać sesję z pamięci działającej przeglądarki. Tryb rodzinny działa tylko w tej przeglądarce; na komputerze dziecka warto dodać konto bez uprawnień administratora. Blokada nie usuwa wszystkich reklam. Do banku na razie lepiej używać dotychczasowej przeglądarki: to wersja testowa.

## Uwagi
[Napisz albo nagraj wiadomość](https://pakersoft.com/feedback/index.html#app=web-browser&lang=pl) lub wyślij e-mail na pakersoft@gmail.com.

[Prywatność](PRIVACY.md) · [Licencja GNU GPL v3](LICENSE.txt) · [Składniki](NOTICE.md) · [pakersoft.com](https://pakersoft.com/)
