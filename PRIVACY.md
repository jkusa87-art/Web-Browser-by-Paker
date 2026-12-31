# Prywatność – Bezpieczna Przeglądarka by Paker

PakerSoft nie zbiera danych o tym, co przeglądasz, i nie ma serwera, na który program by je wysyłał. Zakładki, historia, lista pobranych, ustawienia i pliki cookie są zapisane na Twoim komputerze. Pliki cookie są szyfrowane mechanizmem systemu, a po włączeniu sejfu logowania także Twoim hasłem; pozostałe dane nie są szyfrowane. Odinstalowanie programu ich nie usuwa; możesz je wyczyścić w ustawieniach programu.

Program sam łączy się z:
- GitHub, GitLab (zapasowo jsDelivr), EasyList (easylist-downloads.adblockplus.org) i CERT Polska (hole.cert.pl): listy filtrów i ostrzeżeń oraz sprawdzenie, czy jest nowa wersja,
- pakersoft.com: treść paska na dole okna oraz lista i ikony programów Paker.

Te serwery widzą Twój adres IP, ale nie adresy stron, które otwierasz. Sprawdzanie adresów i ocena treści stron pod kątem oszustw odbywają się tylko na komputerze. Gdy okno przeglądarki traci fokus, program sprawdza schowek pod kątem niebezpiecznych poleceń; treść schowka nie jest zapisywana ani wysyłana. Strażnik Facebooka i komunikatorów czyta wpisy i wiadomości widoczne na ekranie, żeby rozpoznać oszustwo; ich treść nie jest zapisywana ani wysyłana. Te ochrony można wyłączyć w ustawieniach. To, co wpiszesz w pasku adresu jako hasło, trafia do wybranej wyszukiwarki po naciśnięciu Enter. Odwiedzane strony mają własne zasady prywatności.

Szyfrowany DNS jest domyślnie włączony: nazwy otwieranych stron (np. `onet.pl`, bez dalszej części adresu) trafiają do Quad9 zamiast do operatora internetu. W ustawieniach możesz wybrać Cloudflare lub AdGuard albo wyłączyć tę funkcję. Gdy szyfrowany serwer nie odpowiada, używany jest zwykły DNS.

Zapisane hasła są w jednym pliku na Twoim urządzeniu, zaszyfrowanym hasłem głównym. Na telefonie możesz włączyć odblokowanie odciskiem palca; sam odcisk sprawdza Android, program go nie widzi. Przycisk „Sprawdź hasła” pyta serwis Have I Been Pwned o wycieki: wysyła tylko 5 pierwszych znaków skrótu SHA-1 każdego hasła, z których nie da się go odtworzyć. Bez kliknięcia nic nie jest wysyłane.

Na Androidzie działa to samo: ocena stron odbywa się w telefonie, a uBlock Origin sam odświeża listy filtrów. Aparat, mikrofon i lokalizację dostaje tylko strona, której na to pozwolisz.

Tryb prywatny nie zapisuje historii, a pliki cookie i dane stron znikają po zamknięciu okna. Pobrane pliki i dodane zakładki zostają.

---

# Privacy – Safe Browser by Paker

PakerSoft does not collect your browsing data and runs no server for it. Bookmarks, history, downloads list, settings and cookies stay on your computer; cookies are encrypted by the system, and with your password if you turn on the sign-in vault, the rest is not encrypted; uninstalling does not remove them, but you can clear them in the program settings. The program itself connects to GitHub, GitLab (or jsDelivr), EasyList and CERT Polska (lists and update check) and to pakersoft.com (bottom bar). These servers see your IP address, not the pages you open. Scam checks, including a clipboard check for dangerous commands when the window loses focus, run only on your computer. Encrypted DNS is on by default: names of the sites you open (not full addresses) go to Quad9 instead of your internet provider; you can pick Cloudflare or AdGuard or turn it off, and regular DNS is used if the encrypted server does not respond. Saved passwords stay in one file on your device, encrypted with your main password. Fingerprint unlock on the phone is checked by Android; the program never sees the fingerprint. “Check passwords” sends only the first 5 characters of each password’s SHA-1 hash to Have I Been Pwned, and only when you click it. Searches go to the search engine you chose when you press Enter. Private mode keeps no history, and cookies disappear when the window closes.

Kontakt / contact: pakersoft@gmail.com
