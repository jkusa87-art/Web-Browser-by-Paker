; Instalator „Bezpieczna Przeglądarka by Paker” – NSIS 3, kodowanie UTF-8
Unicode true
ManifestDPIAware true
!define APPNAME "Web Browser by Paker"
!define EXE "Web Browser by Paker.exe"
!ifndef VERSION
  !define VERSION "0.25.0"
!endif
!ifndef SRCDIR
  !define SRCDIR "dist\win-unpacked"
!endif
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\PakerWebBrowser"

; /DOLD: wydanie 32-bitowe na Windows XP, Vista, 7, 8 i 8.1 (działa też na nowszych)
!ifdef OLD
  !define SUFFIX " for Old Systems"
  OutFile "Web-Browser-Old-Windows-Setup-${VERSION}.exe"
!else
  !define SUFFIX ""
  OutFile "Web-Browser-Setup-${VERSION}.exe"
!endif
InstallDir "$PROGRAMFILES64\Web Browser by Paker"
InstallDirRegKey HKLM "${UNINSTKEY}" "InstallLocation"
RequestExecutionLevel admin
SetCompressor /SOLID lzma
SetCompressorDictSize 64
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APPNAME}"
VIAddVersionKey "FileDescription" "Instalator ${APPNAME}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Copyright © 2026 PakerSoft (pakersoft.com) – licencja GPL v3"
VIAddVersionKey "CompanyName" "PakerSoft"

!include "MUI2.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"
!include "wznowienie.nsh"
!include "nsDialogs.nsh"
!include "skroty.nsh"

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "header.bmp"
!define MUI_ABORTWARNING
!define MUI_LANGDLL_REGISTRY_ROOT "HKLM"
!define MUI_LANGDLL_REGISTRY_KEY "Software\Paker\WebBrowser"
!define MUI_LANGDLL_REGISTRY_VALUENAME "InstallerLanguage"

!define MUI_WELCOMEPAGE_TITLE "$(T_WELCOME)"
!define MUI_WELCOMEPAGE_TEXT "$(T_WELCOME_TEXT)"

!define MUI_PAGE_CUSTOMFUNCTION_SHOW WelcomeAnimShow
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE WelcomeAnimLeave
!insertmacro MUI_PAGE_WELCOME
Page custom LangPageShow LangPageLeave

; ───── animowany ekran powitalny (4 klatki, kolejność tam i z powrotem) ─────
Var AnimIdx
Var AnimImg
Function WelcomeAnimShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\wa1.bmp" "welcome-1.bmp"
  File "/oname=$PLUGINSDIR\wa2.bmp" "welcome-2.bmp"
  File "/oname=$PLUGINSDIR\wa3.bmp" "welcome-3.bmp"
  File "/oname=$PLUGINSDIR\wa4.bmp" "welcome-4.bmp"
  StrCpy $AnimIdx 0
  StrCpy $AnimImg ""
  ${NSD_CreateTimer} WelcomeAnimTick 200
FunctionEnd
Function WelcomeAnimTick
  Push $0
  IntOp $AnimIdx $AnimIdx + 1
  ${If} $AnimIdx >= 6
    StrCpy $AnimIdx 0
  ${EndIf}
  ${If} $AnimIdx > 3
    IntOp $0 7 - $AnimIdx
  ${Else}
    IntOp $0 $AnimIdx + 1
  ${EndIf}
  ${If} $AnimImg != ""
    ${NSD_FreeImage} $AnimImg
  ${EndIf}
  ${NSD_SetStretchedImage} $mui.WelcomePage.Image "$PLUGINSDIR\wa$0.bmp" $AnimImg
  Pop $0
FunctionEnd
Function WelcomeAnimLeave
  ${NSD_KillTimer} WelcomeAnimTick
FunctionEnd

!insertmacro MUI_PAGE_LICENSE "license.txt"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES

!define MUI_FINISHPAGE_TITLE "$(T_FINISH)"
!define MUI_FINISHPAGE_TEXT "$(T_FINISH_TEXT)"
!define MUI_FINISHPAGE_RUN ""
!define MUI_FINISHPAGE_RUN_TEXT "$(T_RUN)"
!define MUI_FINISHPAGE_RUN_FUNCTION RunAsUser
!define MUI_PAGE_CUSTOMFUNCTION_SHOW FinishImgShow
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!define LP_FULL
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Polish"
!insertmacro MUI_LANGUAGE "German"
!insertmacro MUI_LANGUAGE "French"
!insertmacro MUI_LANGUAGE "Spanish"
!insertmacro MUI_LANGUAGE "Italian"
!insertmacro MUI_LANGUAGE "PortugueseBR"
!insertmacro MUI_LANGUAGE "Dutch"
!insertmacro MUI_LANGUAGE "Czech"
!insertmacro MUI_LANGUAGE "Slovak"
!insertmacro MUI_LANGUAGE "Ukrainian"
!insertmacro MUI_LANGUAGE "Russian"
!insertmacro MUI_LANGUAGE "Turkish"
!insertmacro MUI_LANGUAGE "SimpChinese"
!include "langpage.nsh"
!insertmacro MUI_RESERVEFILE_LANGDLL

LangString APPTITLE ${LANG_POLISH} "Bezpieczna Przeglądarka by Paker"
LangString T_WELCOME ${LANG_POLISH} "Bezpieczna Przeglądarka by Paker"
LangString T_WELCOME_TEXT ${LANG_POLISH} "Mniej reklam, mniej oszustw.$\r$\n$\r$\nKarty, zakładki, historia, pobieranie i tryb prywatny, a do tego wbudowana blokada reklam i ostrzeżenia przed oszustwami. Bez konta. Wersja testowa."
LangString T_FINISH ${LANG_POLISH} "Gotowe"
LangString T_FINISH_TEXT ${LANG_POLISH} "Bezpieczna Przeglądarka by Paker jest zainstalowana."
LangString T_RUN ${LANG_POLISH} "Uruchom Bezpieczną Przeglądarkę by Paker"
LangString M_X64 ${LANG_POLISH} "Ten program wymaga 64-bitowego Windows 10 lub 11."
LangString M_SHORTCUT ${LANG_POLISH} "mniej reklam, mniej oszustw"
LangString APPTITLE ${LANG_ENGLISH} "Safe Browser by Paker"
LangString T_WELCOME ${LANG_ENGLISH} "Safe Browser by Paker"
LangString T_WELCOME_TEXT ${LANG_ENGLISH} "Fewer ads, fewer scams.$\r$\n$\r$\nTabs, bookmarks, history, downloads and private mode, plus a built-in ad blocker and scam warnings. No account. Test version."
LangString T_FINISH ${LANG_ENGLISH} "Done"
LangString T_FINISH_TEXT ${LANG_ENGLISH} "Safe Browser by Paker – done."
LangString T_RUN ${LANG_ENGLISH} "Run Safe Browser by Paker"
LangString M_X64 ${LANG_ENGLISH} "This program requires 64-bit Windows 10 or 11."
LangString M_SHORTCUT ${LANG_ENGLISH} "fewer ads, fewer scams"
LangString APPTITLE ${LANG_GERMAN} "Sicherer Browser by Paker"
LangString T_WELCOME ${LANG_GERMAN} "Sicherer Browser by Paker"
LangString T_WELCOME_TEXT ${LANG_GERMAN} "Weniger Werbung, weniger Betrug.$\r$\n$\r$\nTabs, Lesezeichen, Verlauf, Downloads und privater Modus, dazu ein Werbeblocker und Betrugswarnungen. Ohne Konto. Testversion."
LangString T_FINISH ${LANG_GERMAN} "Fertig"
LangString T_FINISH_TEXT ${LANG_GERMAN} "Sicherer Browser by Paker – fertig."
LangString T_RUN ${LANG_GERMAN} "Sicherer Browser by Paker starten"
LangString M_X64 ${LANG_GERMAN} "Dieses Programm benötigt Windows 10 oder 11 (64 Bit)."
LangString M_SHORTCUT ${LANG_GERMAN} "weniger Werbung, weniger Betrug"
LangString APPTITLE ${LANG_FRENCH} "Navigateur Sûr by Paker"
LangString T_WELCOME ${LANG_FRENCH} "Navigateur Sûr by Paker"
LangString T_WELCOME_TEXT ${LANG_FRENCH} "Moins de pubs, moins d’arnaques.$\r$\n$\r$\nOnglets, favoris, historique, téléchargements et mode privé, avec bloqueur de pubs et alertes anti-arnaque. Sans compte. Version de test."
LangString T_FINISH ${LANG_FRENCH} "Terminé"
LangString T_FINISH_TEXT ${LANG_FRENCH} "Navigateur Sûr by Paker – terminé."
LangString T_RUN ${LANG_FRENCH} "Lancer Navigateur Sûr by Paker"
LangString M_X64 ${LANG_FRENCH} "Ce programme nécessite Windows 10 ou 11 en 64 bits."
LangString M_SHORTCUT ${LANG_FRENCH} "moins de pubs, moins d’arnaques"
LangString APPTITLE ${LANG_SPANISH} "Navegador Seguro by Paker"
LangString T_WELCOME ${LANG_SPANISH} "Navegador Seguro by Paker"
LangString T_WELCOME_TEXT ${LANG_SPANISH} "Menos anuncios, menos estafas.$\r$\n$\r$\nPestañas, marcadores, historial, descargas y modo privado, con bloqueador de anuncios y avisos de estafa. Sin cuenta. Versión de prueba."
LangString T_FINISH ${LANG_SPANISH} "Listo"
LangString T_FINISH_TEXT ${LANG_SPANISH} "Navegador Seguro by Paker – listo."
LangString T_RUN ${LANG_SPANISH} "Ejecutar Navegador Seguro by Paker"
LangString M_X64 ${LANG_SPANISH} "Este programa requiere Windows 10 u 11 de 64 bits."
LangString M_SHORTCUT ${LANG_SPANISH} "menos anuncios, menos estafas"
LangString APPTITLE ${LANG_ITALIAN} "Browser Sicuro by Paker"
LangString T_WELCOME ${LANG_ITALIAN} "Browser Sicuro by Paker"
LangString T_WELCOME_TEXT ${LANG_ITALIAN} "Meno pubblicità, meno truffe.$\r$\n$\r$\nSchede, preferiti, cronologia, download e modalità privata, con blocco pubblicità e avvisi antitruffa. Senza account. Versione di prova."
LangString T_FINISH ${LANG_ITALIAN} "Fine"
LangString T_FINISH_TEXT ${LANG_ITALIAN} "Browser Sicuro by Paker – fine."
LangString T_RUN ${LANG_ITALIAN} "Avvia Browser Sicuro by Paker"
LangString M_X64 ${LANG_ITALIAN} "Questo programma richiede Windows 10 o 11 a 64 bit."
LangString M_SHORTCUT ${LANG_ITALIAN} "meno pubblicità, meno truffe"
LangString APPTITLE ${LANG_PORTUGUESEBR} "Navegador Seguro by Paker"
LangString T_WELCOME ${LANG_PORTUGUESEBR} "Navegador Seguro by Paker"
LangString T_WELCOME_TEXT ${LANG_PORTUGUESEBR} "Menos anúncios, menos fraudes.$\r$\n$\r$\nSeparadores, marcadores, histórico, transferências e modo privado, com bloqueio de anúncios e avisos de fraude. Sem conta. Versão de teste."
LangString T_FINISH ${LANG_PORTUGUESEBR} "Concluído"
LangString T_FINISH_TEXT ${LANG_PORTUGUESEBR} "Navegador Seguro by Paker – concluído."
LangString T_RUN ${LANG_PORTUGUESEBR} "Executar Navegador Seguro by Paker"
LangString M_X64 ${LANG_PORTUGUESEBR} "Este programa requer Windows 10 ou 11 de 64 bits."
LangString M_SHORTCUT ${LANG_PORTUGUESEBR} "menos anúncios, menos fraudes"
LangString APPTITLE ${LANG_DUTCH} "Veilige Browser by Paker"
LangString T_WELCOME ${LANG_DUTCH} "Veilige Browser by Paker"
LangString T_WELCOME_TEXT ${LANG_DUTCH} "Minder reclame, minder oplichting.$\r$\n$\r$\nTabbladen, bladwijzers, geschiedenis, downloads en privémodus, met reclameblokkering en fraudewaarschuwingen. Zonder account. Testversie."
LangString T_FINISH ${LANG_DUTCH} "Klaar"
LangString T_FINISH_TEXT ${LANG_DUTCH} "Veilige Browser by Paker – klaar."
LangString T_RUN ${LANG_DUTCH} "Veilige Browser by Paker starten"
LangString M_X64 ${LANG_DUTCH} "Dit programma vereist 64-bits Windows 10 of 11."
LangString M_SHORTCUT ${LANG_DUTCH} "minder reclame, minder oplichting"
LangString APPTITLE ${LANG_CZECH} "Bezpečný prohlížeč by Paker"
LangString T_WELCOME ${LANG_CZECH} "Bezpečný prohlížeč by Paker"
LangString T_WELCOME_TEXT ${LANG_CZECH} "Méně reklam, méně podvodů.$\r$\n$\r$\nPanely, záložky, historie, stahování a soukromý režim, k tomu blokování reklam a varování před podvody. Bez účtu. Testovací verze."
LangString T_FINISH ${LANG_CZECH} "Hotovo"
LangString T_FINISH_TEXT ${LANG_CZECH} "Bezpečný prohlížeč by Paker – hotovo."
LangString T_RUN ${LANG_CZECH} "Spustit Bezpečný prohlížeč by Paker"
LangString M_X64 ${LANG_CZECH} "Tento program vyžaduje 64bitový Windows 10 nebo 11."
LangString M_SHORTCUT ${LANG_CZECH} "méně reklam, méně podvodů"
LangString APPTITLE ${LANG_SLOVAK} "Bezpečný prehliadač by Paker"
LangString T_WELCOME ${LANG_SLOVAK} "Bezpečný prehliadač by Paker"
LangString T_WELCOME_TEXT ${LANG_SLOVAK} "Menej reklám, menej podvodov.$\r$\n$\r$\nKarty, záložky, história, sťahovanie a súkromný režim, k tomu blokovanie reklám a varovania pred podvodmi. Bez účtu. Testovacia verzia."
LangString T_FINISH ${LANG_SLOVAK} "Hotovo"
LangString T_FINISH_TEXT ${LANG_SLOVAK} "Bezpečný prehliadač by Paker – hotovo."
LangString T_RUN ${LANG_SLOVAK} "Spustiť Bezpečný prehliadač by Paker"
LangString M_X64 ${LANG_SLOVAK} "Tento program vyžaduje 64-bitový Windows 10 alebo 11."
LangString M_SHORTCUT ${LANG_SLOVAK} "menej reklám, menej podvodov"
LangString APPTITLE ${LANG_UKRAINIAN} "Безпечний браузер by Paker"
LangString T_WELCOME ${LANG_UKRAINIAN} "Безпечний браузер by Paker"
LangString T_WELCOME_TEXT ${LANG_UKRAINIAN} "Менше реклами, менше шахрайства.$\r$\n$\r$\nВкладки, закладки, історія, завантаження й приватний режим, а також блокування реклами та попередження про шахрайство. Без облікового запису. Тестова версія."
LangString T_FINISH ${LANG_UKRAINIAN} "Готово"
LangString T_FINISH_TEXT ${LANG_UKRAINIAN} "Безпечний браузер by Paker – готово."
LangString T_RUN ${LANG_UKRAINIAN} "Запустити Безпечний браузер by Paker"
LangString M_X64 ${LANG_UKRAINIAN} "Для програми потрібна 64-бітна Windows 10 або 11."
LangString M_SHORTCUT ${LANG_UKRAINIAN} "менше реклами, менше шахрайства"
LangString APPTITLE ${LANG_RUSSIAN} "Безопасный браузер by Paker"
LangString T_WELCOME ${LANG_RUSSIAN} "Безопасный браузер by Paker"
LangString T_WELCOME_TEXT ${LANG_RUSSIAN} "Меньше рекламы, меньше мошенничества.$\r$\n$\r$\nВкладки, закладки, история, загрузки и приватный режим, а также блокировка рекламы и предупреждения о мошенничестве. Без учётной записи. Тестовая версия."
LangString T_FINISH ${LANG_RUSSIAN} "Готово"
LangString T_FINISH_TEXT ${LANG_RUSSIAN} "Безопасный браузер by Paker – готово."
LangString T_RUN ${LANG_RUSSIAN} "Запустить Безопасный браузер by Paker"
LangString M_X64 ${LANG_RUSSIAN} "Для программы нужна 64-разрядная Windows 10 или 11."
LangString M_SHORTCUT ${LANG_RUSSIAN} "меньше рекламы, меньше мошенничества"
LangString APPTITLE ${LANG_TURKISH} "Güvenli Tarayıcı by Paker"
LangString T_WELCOME ${LANG_TURKISH} "Güvenli Tarayıcı by Paker"
LangString T_WELCOME_TEXT ${LANG_TURKISH} "Daha az reklam, daha az dolandırıcılık.$\r$\n$\r$\nSekmeler, yer imleri, geçmiş, indirmeler ve gizli mod; ayrıca reklam engelleme ve dolandırıcılık uyarıları. Hesap gerekmez. Test sürümü."
LangString T_FINISH ${LANG_TURKISH} "Bitti"
LangString T_FINISH_TEXT ${LANG_TURKISH} "Güvenli Tarayıcı by Paker – bitti."
LangString T_RUN ${LANG_TURKISH} "Güvenli Tarayıcı by Paker uygulamasını çalıştır"
LangString M_X64 ${LANG_TURKISH} "Bu program 64 bit Windows 10 veya 11 gerektirir."
LangString M_SHORTCUT ${LANG_TURKISH} "daha az reklam, daha az dolandırıcılık"
LangString APPTITLE ${LANG_SIMPCHINESE} "安全浏览器 by Paker"
LangString T_WELCOME ${LANG_SIMPCHINESE} "安全浏览器 by Paker"
LangString T_WELCOME_TEXT ${LANG_SIMPCHINESE} "更少广告，更少诈骗.$\r$\n$\r$\n标签页、书签、历史记录、下载和隐私模式，内置广告拦截和诈骗警告。无需账号。测试版。"
LangString T_FINISH ${LANG_SIMPCHINESE} "完成"
LangString T_FINISH_TEXT ${LANG_SIMPCHINESE} "安全浏览器 by Paker – 完成."
LangString T_RUN ${LANG_SIMPCHINESE} "运行 安全浏览器 by Paker"
LangString M_X64 ${LANG_SIMPCHINESE} "本程序需要 64 位 Windows 10 或 11。"
LangString M_SHORTCUT ${LANG_SIMPCHINESE} "更少广告，更少诈骗"
Name "$(APPTITLE)${SUFFIX}"
BrandingText "$(APPTITLE)${SUFFIX} ${VERSION}"


; Uruchomienie programu na koncie użytkownika (bez uprawnień administratora) – przez Eksploratora.
Function RunAsUser
  Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
FunctionEnd

Var FinImg
Function FinishImgShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\fin.bmp" "welcome.bmp"
  ${NSD_SetStretchedImage} $mui.FinishPage.Image "$PLUGINSDIR\fin.bmp" $FinImg
FunctionEnd

; Dawne nazwy (do wersji 0.10.0): stare skróty znikają, na pulpicie zastępuje je skrót z nową nazwą.
!macro DawnySkrot NAZWA
  Delete "$SMPROGRAMS\${NAZWA} by Paker.lnk"
  Delete "$DESKTOP\${NAZWA} by Paker.lnk"
!macroend

Section "Program" SecMain
  SectionIn RO
  SetShellVarContext all
  ; zamknij działającą wersję (aktualizacja)
  !insertmacro PakerZapiszPrace "Web Browser by Paker"
  nsExec::Exec 'taskkill /im "${EXE}" /f'
  Sleep 400
  ; folder instalacji zawsze kończy się na „Web Browser by Paker” – odinstalowanie nie usunie cudzych plików
  ${GetFileName} "$INSTDIR" $0
  ${If} $0 != "Web Browser by Paker"
    StrCpy $INSTDIR "$INSTDIR\Web Browser by Paker"
  ${EndIf}
  SetOutPath "$INSTDIR"
  File /r /x "*.pdb" "${SRCDIR}\*.*"
  File "license.txt"
  WriteUninstaller "$INSTDIR\Odinstaluj.exe"

  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}" "" "$INSTDIR\${EXE}"
  !insertmacro DawnySkrot "Przeglądarka Internetowa"
  !insertmacro DawnySkrot "Web Browser"
  !insertmacro DawnySkrot "Webbrowser"
  !insertmacro DawnySkrot "Navigateur Web"
  !insertmacro DawnySkrot "Navegador web"
  !insertmacro DawnySkrot "Browser web"
  !insertmacro DawnySkrot "Webový prohlížeč"
  !insertmacro DawnySkrot "Webový prehliadač"
  !insertmacro DawnySkrot "Веббраузер"
  !insertmacro DawnySkrot "Веб-браузер"
  !insertmacro DawnySkrot "Web Tarayıcısı"
  !insertmacro DawnySkrot "网页浏览器"
  CreateShortCut "$SMPROGRAMS\$(APPTITLE).lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0 SW_SHOWNORMAL "" "$(M_SHORTCUT)"
  ; Zgłoszenie programu jako przeglądarki; domyślną wybiera sam użytkownik w ustawieniach Windows.
  WriteRegStr HKLM "Software\Classes\PakerWebBrowser.HTML" "" "$(APPTITLE)"
  WriteRegStr HKLM "Software\Classes\PakerWebBrowser.HTML\DefaultIcon" "" "$INSTDIR\${EXE},0"
  WriteRegStr HKLM "Software\Classes\PakerWebBrowser.HTML\shell\open\command" "" '"$INSTDIR\${EXE}" "%1"'
  !define SMI "Software\Clients\StartMenuInternet\PakerWebBrowser"
  WriteRegStr HKLM "${SMI}" "" "$(APPTITLE)"
  WriteRegStr HKLM "${SMI}\DefaultIcon" "" "$INSTDIR\${EXE},0"
  WriteRegStr HKLM "${SMI}\shell\open\command" "" '"$INSTDIR\${EXE}"'
  WriteRegStr HKLM "${SMI}\Capabilities" "ApplicationName" "$(APPTITLE)"
  WriteRegStr HKLM "${SMI}\Capabilities" "ApplicationDescription" "$(M_SHORTCUT)"
  WriteRegStr HKLM "${SMI}\Capabilities" "ApplicationIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKLM "${SMI}\Capabilities\StartMenu" "StartMenuInternet" "PakerWebBrowser"
  WriteRegStr HKLM "${SMI}\Capabilities\URLAssociations" "http" "PakerWebBrowser.HTML"
  WriteRegStr HKLM "${SMI}\Capabilities\URLAssociations" "https" "PakerWebBrowser.HTML"
  WriteRegStr HKLM "${SMI}\Capabilities\FileAssociations" ".html" "PakerWebBrowser.HTML"
  WriteRegStr HKLM "${SMI}\Capabilities\FileAssociations" ".htm" "PakerWebBrowser.HTML"
  WriteRegStr HKLM "Software\RegisteredApplications" "Web Browser by Paker" "${SMI}\Capabilities"
  ${IfNot} ${FileExists} "$DESKTOP\$(APPTITLE).lnk"
    CreateShortCut "$DESKTOP\$(APPTITLE).lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0 SW_SHOWNORMAL "" "$(M_SHORTCUT)"
  ${EndIf}
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayName" "$(APPTITLE)${SUFFIX}"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "${UNINSTKEY}" "Publisher" "pakersoft.com"
  WriteRegStr HKLM "${UNINSTKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Odinstaluj.exe"'
  WriteRegStr HKLM "${UNINSTKEY}" "QuietUninstallString" '"$INSTDIR\Odinstaluj.exe" /S'
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKLM "${UNINSTKEY}" "EstimatedSize" "$0"

  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd

; po cichej aktualizacji z programu (/S /RUN) – uruchom nową wersję na koncie użytkownika
Function .onInstSuccess
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/RUN" $R1
  ${IfNot} ${Errors}
    Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
  ${EndIf}
FunctionEnd

Function .onInit
  Call LangParse
!ifndef OLD
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "$(M_X64)" /SD IDOK
    Abort
  ${EndIf}
!endif
  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}
FunctionEnd

Function un.onInit
  !insertmacro MUI_UNGETLANGUAGE
  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}
FunctionEnd

Section "Uninstall"
  SetShellVarContext all
  nsExec::Exec 'taskkill /im "${EXE}" /f'
  Sleep 300
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}"
  DeleteRegValue HKLM "Software\RegisteredApplications" "Web Browser by Paker"
  DeleteRegKey HKLM "Software\Clients\StartMenuInternet\PakerWebBrowser"
  DeleteRegKey HKLM "Software\Classes\PakerWebBrowser.HTML"
  DeleteRegKey HKLM "Software\Paker\WebBrowser"
  !insertmacro PakerUsunSkroty "$INSTDIR\${EXE}" all
  !include "uninstall-files.nsh"
  Delete "$INSTDIR\license.txt"
  Delete "$INSTDIR\Odinstaluj.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKLM "${UNINSTKEY}"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd
