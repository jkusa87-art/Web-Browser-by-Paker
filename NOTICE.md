# Bezpieczna Przeglądarka by Paker

Copyright © 2026 PakerSoft (pakersoft.com). Licencja GNU GPL v3 (`LICENSE.txt`).

Składniki obce / Third-party components:
- Electron (MIT) i Chromium (BSD-3-Clause i inne; pełna lista w pliku `LICENSES.chromium.html` obok programu)
- wersja na starsze Windows: electron-legacy (BSD-3-Clause; Electron: MIT), https://github.com/Alex313031/electron-legacy
- adblock-rust (MPL-2.0), https://github.com/brave/adblock-rust, silnik blokady, bez zmian; most w `desktop/native/`
- neon, serde, regex, cssparser, selectors i inne biblioteki Rust (MIT, Apache-2.0, MPL-2.0; lista w `desktop/native/Cargo.lock`)
- listy i skrypty Brave: https://github.com/brave/adblock-lists i https://github.com/brave/adblock-resources (MPL-2.0)
- listy AdGuard: https://github.com/AdguardTeam/FiltersRegistry (LGPL-3.0 / GPL-3.0)
- skrypty pomocnicze uBlock Origin (GPL-3.0) w postaci przygotowanej przez projekt Ghostery Adblocker (MPL-2.0)
- listy filtrów uBlock Origin (GPL-3.0) i EasyList / EasyPrivacy (GPL-3.0 lub CC BY-SA 3.0), dołączone do wydania i odświeżane z sieci
- wersja na Androida: GeckoView (MPL-2.0, Mozilla) i uBlock Origin (GPL-3.0, https://github.com/gorhill/uBlock); w uBlock włączone są dodatkowo listy okienek cookie, kod jest bez zmian
- listy HaGeZi DNS Blocklists (GPL-3.0) i StevenBlack hosts (MIT): pobierane na komputer użytkownika, niedołączone do programu
- Oficjalne Polskie Filtry (certyficate.it, CC BY-NC-SA 4.0), EasyList Polish i lista ostrzeżeń CERT Polska: pobierane na komputer użytkownika, niedołączone do programu

Nazwy wyszukiwarek i serwisów należą do ich właścicieli. Projekt nie jest powiązany z Brave, AdGuard, uBlock Origin, EasyList, Ghostery ani CERT Polska.
