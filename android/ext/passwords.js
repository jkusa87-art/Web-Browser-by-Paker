'use strict';
/* Formularze logowania: ten sam kod co na komputerze (desktop/preload-page.js), a rozmawia z programem osobnym połączeniem każdej ramki. */
(function () {
  const r = true; let port = null, fill = () => {}, kind = '';
  const open = () => { if (!port) { const p = (port = browser.runtime.connectNative('paker')); p.onMessage.addListener((m) => { if (m.fill) fill(null, m.fill); }); p.onDisconnect.addListener(() => { if (port === p) port = null; }); } return port; };
  const ipcRenderer = { send(type, d) { if (type === 'pw-form') { kind = d; if (!d && !port) return; } try { open().postMessage({ type, d }); } catch { port = null; } }, on(type, f) { fill = f; } };
  window.addEventListener('pageshow', (e) => { if (e.persisted && kind) { port = null; ipcRenderer.send('pw-form', kind); } }); // powrót przyciskiem Wstecz
/*__FORMULARZE__*/})();
