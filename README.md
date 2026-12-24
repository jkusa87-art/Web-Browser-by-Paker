<p align="center"><img src="desktop/build/icon.png" width="128" alt=""></p>

# Przeglądarka Internetowa by Paker (wersja testowa)

🇵🇱 Polski | [🇬🇧 English](README.en.md)

**Internet bez natrętnych reklam.** Przeglądarka na silniku Chromium z wbudowaną blokadą reklam. Bez konta.

| System | Plik |
|---|---|
| **Windows 10 i 11** | [`Web-Browser-Windows.exe`](https://github.com/jkusa87-art/Web-Browser-by-Paker/releases/latest/download/Web-Browser-Windows.exe) |
| **Linux** | [`Web-Browser-Linux.AppImage`](https://github.com/jkusa87-art/Web-Browser-by-Paker/releases/latest/download/Web-Browser-Linux.AppImage) |

Windows może pokazać ostrzeżenie SmartScreen, bo pliki nie mają płatnego podpisu cyfrowego. Sumy kontrolne: `SHA256SUMS.txt` przy wydaniu.

## Co potrafi
- blokuje reklamy i skrypty śledzące otwartym silnikiem adblock-rust, z którego korzysta też Brave, z listami uBlock Origin, EasyList, Brave, AdGuard i polskimi (odświeżane same), z licznikiem i wyłącznikiem dla pojedynczej strony,
- ostrzega przed stronami z listy ostrzeżeń CERT Polska,
- usuwa z linków parametry śledzące (np. `fbclid`, `gclid`) i wysyła stronom sygnał „nie sprzedawaj moich danych” (GPC),
- sama odrzuca zbędne pliki cookie w okienkach zgody (można to zmienić),
- karty, zakładki, historia, pobieranie, tryb prywatny, szukanie na stronie, drukowanie i zapis do PDF,
- 14 języków, tryb jasny, ciemny i jak w systemie.

## Czego jeszcze nie ma
- zapamiętywania haseł, synchronizacji i importu z innych przeglądarek,
- rozszerzeń,
- filmów z zabezpieczeniem DRM (Netflix, Disney+, HBO Max, Prime Video),
- ochrony Google Safe Browsing: przed oszustwami ostrzega lista CERT Polska i lista „badware” uBlock Origin, a to nie obejmuje wszystkich zagrożeń.

Żadna blokada nie usuwa wszystkich reklam. Do banku na razie lepiej używać dotychczasowej przeglądarki: to wersja testowa.

## Uwagi
[Napisz albo nagraj wiadomość](https://pakersoft.com/feedback/index.html#app=web-browser&lang=pl) lub wyślij e-mail na pakersoft@gmail.com.

[Prywatność](PRIVACY.md) · [Licencja GNU GPL v3](LICENSE.txt) · [Składniki](NOTICE.md) · [pakersoft.com](https://pakersoft.com/)
