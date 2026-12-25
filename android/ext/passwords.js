'use strict';
/* Formularze logowania: ten sam kod co na komputerze (desktop/preload-page.js), a rozmawia z programem osobnym połączeniem każdej ramki. */
(function () {
  const r = true; let port = null, fill = () => {}, kind = '', text = false;
  const open = () => { if (!port) { const p = (port = browser.runtime.connectNative('paker')); p.onMessage.addListener((m) => { if (m.fill) fill(null, m.fill); }); p.onDisconnect.addListener(() => { if (port === p) port = null; }); } return port; };
  const ipcRenderer = { send(type, d) { if (type === 'pw-form') { kind = d; if (!d && !port) return; } if (type === 'pw-typed') text = d; try { open().postMessage({ type, d }); } catch { port = null; } }, on(type, f) { fill = f; } };
  window.addEventListener('pagehide', () => { const p = port; port = null; if (p) { try { p.postMessage({ type: 'pw-form', d: '' }); p.disconnect(); } catch { /* już zamknięte */ } } }); // silnik trzyma opuszczoną stronę w pamięci, więc sam połączenia nie zamknie
  window.addEventListener('pageshow', (e) => { if (!e.persisted) return; if (kind) ipcRenderer.send('pw-form', kind); if (text) ipcRenderer.send('pw-typed', true); }); // powrót przyciskiem Wstecz
/*__FORMULARZE__*/})();
