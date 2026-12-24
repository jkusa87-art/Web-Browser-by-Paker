'use strict';
// Przeglądarka Internetowa by Paker – program na Windows i Linuksa (Electron, silnik Chromium).
// Każda karta to osobny widok bez dostępu do programu. Interfejs (ui/) to jedyna strona, która może wydawać polecenia.
const { app, BaseWindow, WebContentsView, Menu, clipboard, dialog, ipcMain, session, shell, net } = require('electron');
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const A = require('./lib/address'), I18N = require('./ui/i18n');

const TEST = process.env.PAKER_TEST_DIR; // testy: osobny folder danych
if (TEST) { app.setPath('userData', TEST); app.setPath('desktop', TEST); }
const UI = pathToFileURL(path.join(__dirname, 'ui', 'index.html')).href;
const REPO = 'jkusa87-art/Web-Browser-by-Paker';
const store = require('./lib/store')(app.getPath('userData'));
const saveDir = require('./lib/paker-folder')('Przeglądarka Internetowa', 'Web Browser');
const DEFAULTS = { engine: 'google', adblock: true, consent: 'reject', restore: true, off: [], perms: {}, blocked: 0 };
const cfg = store.get('settings', {}); for (const k in DEFAULTS) if (typeof cfg[k] !== typeof DEFAULTS[k]) cfg[k] = structuredClone(DEFAULTS[k]);
const bookmarks = store.get('bookmarks', []), history = store.get('history', []), downloads = store.get('downloads', []), icons = store.get('icons', {});
let lang = I18N.code(app.getLocale()), shield, updateTo = '', nextId = 1, quitting = false;
const T = (k, v) => I18N.t(lang, k, v);
const wins = new Set(), liveDownloads = new Map(), asks = new Map(), passed = new Set();

// Strony dostają zwykły identyfikator Chromium; nazwa programu i Electrona psuje działanie części stron.
const FULL_UA = app.userAgentFallback;
app.userAgentFallback = FULL_UA.replace(/\s\S*(web-browser-by-paker|WebBrowserbyPaker)\/\S+/i, '').replace(/\sElectron\/\S+/, '');

const winOf = (wc) => { for (const w of wins) if (w.ui.webContents === wc || w.tabs.some((t) => t.wc === wc)) return w; return null; };
const tabOf = (id) => { for (const w of wins) for (const t of w.tabs) if (t.wcId === id) return t; return null; };
const siteOff = (h) => { h = String(h || '').replace(/^www\./, ''); return cfg.off.some((x) => h === x || h.endsWith('.' + x)); };
const isPage = (u) => /^(https?|file|view-source|blob|data|about):/i.test(u || '');

/* ───── sesje ───── */
const ready = new WeakSet();
function prepare(ses, priv) {
  if (ready.has(ses)) return ses; ready.add(ses);
  ses.setUserAgent(app.userAgentFallback);
  ses.registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'preload-page.js') });
  shield.attach(ses);
  ses.on('will-download', (e, item, wc) => startDownload(item, wc, priv));
  const AUTO = new Set(['fullscreen', 'pointerLock', 'clipboard-sanitized-write', 'keyboardLock']);
  const NAMES = { geolocation: 'lokalizacja', notifications: 'powiadomienia', 'clipboard-read': 'schowek' };
  const perms = priv ? {} : cfg.perms;
  const keys = (p, d) => (p === 'media' ? (d.mediaTypes || (d.mediaType ? [d.mediaType] : [])).map((x) => (x === 'video' ? 'kamera' : 'mikrofon')) : NAMES[p] ? [NAMES[p]] : []);
  const originOf = (u) => { try { const o = new URL(u); return o.protocol === 'https:' || o.hostname === 'localhost' ? o.origin : ''; } catch { return ''; } };
  ses.setPermissionCheckHandler((wc, p, origin, d) => { if (AUTO.has(p)) return true; const o = originOf(origin), k = keys(p, d || {}); return !!o && k.length > 0 && k.every((x) => perms[o] && perms[o][x] === true); });
  ses.setPermissionRequestHandler(async (wc, p, cb, d) => {
    if (AUTO.has(p)) return cb(true);
    const o = originOf(d.requestingUrl || d.securityOrigin || ''), k = keys(p, d), w = winOf(wc);
    if (!o || !k.length || !w) return cb(false);
    const known = k.map((x) => perms[o] && perms[o][x]);
    if (known.every((x) => x === true)) return cb(true);
    if (known.some((x) => x === false)) return cb(false);
    const yes = await w.ask({ text: T('{n} chce używać: {p}', { n: A.host(o), p: k.map((x) => T(x)).join(', ') }), yes: T('Zezwól'), no: T('Blokuj') });
    if (yes === null) return cb(false); // okno zamknięte bez decyzji: nic nie zapamiętujemy
    perms[o] = perms[o] || {}; k.forEach((x) => { perms[o][x] = !!yes; }); if (!priv) store.save('settings');
    cb(!!yes);
  });
  return ses;
}

/* ───── pobieranie ───── */
const RISKY = /\.(exe|msi|msix|appx|bat|cmd|com|scr|ps1|vbs|js|jse|wsf|hta|lnk|reg|jar|apk|deb|rpm|sh|run|appimage|desktop|iso|img|dll|cpl)$/i;
function freeName(dir, name) {
  const p = path.parse(name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^\.+/, '_').slice(-180) || 'plik'); let f = path.join(dir, p.base), n = 2;
  const taken = (x) => fs.existsSync(x) || [...liveDownloads.values()].some((l) => l.d.path === x);
  while (taken(f)) f = path.join(dir, `${p.name} (${n++})${p.ext}`);
  return f;
}
function startDownload(item, wc, priv) {
  const file = freeName(saveDir(), item.getFilename()); item.setSavePath(file);
  const d = { id: 'd' + Date.now() + nextId++, name: path.basename(file), path: file, url: priv ? '' : item.getURL().slice(0, 2000), state: 'progress', got: 0, size: item.getTotalBytes(), at: Date.now(), priv: priv || undefined };
  downloads.unshift(d); liveDownloads.set(d.id, { d, item });
  const src = item.getURL();
  item.on('updated', (e, s) => { d.got = item.getReceivedBytes(); d.size = item.getTotalBytes(); d.state = s === 'interrupted' ? 'interrupted' : item.isPaused() ? 'paused' : 'progress'; tell('downloads'); });
  item.once('done', (e, s) => {
    liveDownloads.delete(d.id); d.state = s === 'completed' ? 'done' : 'failed'; d.got = item.getReceivedBytes(); d.size = d.size || d.got;
    // Windows ma wiedzieć, że plik jest z internetu (SmartScreen); w trybie prywatnym bez adresu
    if (s === 'completed' && process.platform === 'win32') try { fs.writeFileSync(file + ':Zone.Identifier', '[ZoneTransfer]\r\nZoneId=3\r\n' + (priv || !/^https?:/.test(src) ? '' : 'HostUrl=' + src.replace(/[\r\n]/g, '') + '\r\n')); } catch { /* dysk bez NTFS */ }
    keepDownloads(); tell('downloads'); say(s === 'completed' ? T('Zapisano: {n}', { n: d.name }) : T('Przerwane') + ': ' + d.name, winOf(wc));
  });
  tell('downloads', true);
  const t = wc && tabOf(wc.id); if (t) { t.going = ''; if (!t.seen) setImmediate(() => { if (t.w.tabs.length > 1) t.w.close(t.id); else { t.url = ''; t.show('home'); } }); t.w.changed(); } // pusta karta otwarta tylko po to, by coś pobrać
}
function keepDownloads() { if (downloads.length > 300) downloads.length = 300; store.set('downloads', downloads.filter((d) => !d.priv && !liveDownloads.has(d.id))); }
const publicDownloads = (priv) => downloads.filter((d) => priv || !d.priv).map((d) => ({ id: d.id, name: d.name, state: d.state, got: d.got, size: d.size, at: d.at, host: A.host(d.url) }));
let dlTimer = 0;
function tell(what, now) { if (what !== 'downloads') return; const go = () => { dlTimer = 0; for (const w of wins) w.send('downloads', publicDownloads(w.priv)); }; if (now) go(); else if (!dlTimer) dlTimer = setTimeout(go, 250); }
const say = (text, w) => { for (const x of w ? [w] : wins) x.send('toast', text); };

/* ───── karta ───── */
class Tab {
  constructor(w, o = {}) { this.w = w; this.id = nextId++; this.url = ''; this.title = ''; this.icon = ''; this.page = o.page || 'home'; this.blocked = 0; this.zoom = 0; this.lazy = o.lazy || ''; if (this.lazy) { this.url = this.lazy; this.title = o.title || ''; this.page = ''; this.icon = icons[A.host(this.url)] || ''; } }
  get wc() { return this.view && !this.view.webContents.isDestroyed() ? this.view.webContents : null; }
  make(options) {
    if (this.wc) return this.wc;
    this.view = new WebContentsView({ ...options, webPreferences: { ...(options && options.webPreferences), session: this.w.ses, contextIsolation: true, nodeIntegration: false, sandbox: true, webviewTag: false, plugins: true, nodeIntegrationInSubFrames: true, preload: undefined, spellcheck: true } });
    this.view.setBackgroundColor('#ffffff'); this.wcId = this.view.webContents.id; this.bind(this.view.webContents); this.w.place(); return this.wc;
  }
  bind(wc) {
    const ch = () => this.w.changed();
    wc.on('page-title-updated', (e, t) => { this.title = t; this.remember(); ch(); });
    wc.on('page-favicon-updated', (e, list) => this.favicon(list));
    wc.on('did-start-loading', () => { this.loading = true; ch(); });
    wc.on('did-stop-loading', () => { this.loading = false; ch(); });
    wc.on('did-start-navigation', (d) => { if (d.isMainFrame && !d.isSameDocument) { this.going = d.url; ch(); } });
    wc.on('did-navigate', (e, u) => { this.seen = true; this.url = u; this.page = ''; this.error = null; this.title = ''; this.icon = icons[A.host(u)] || ''; this.blocked = 0; this.going = ''; this.w.place(); this.remember(); ch(); });
    wc.on('did-navigate-in-page', (e, u, main) => { if (main) { this.url = u; this.remember(); ch(); } });
    wc.on('did-fail-load', (e, code, desc, u, main) => {
      if (!main || code === -3) return; this.going = '';
      if (this.upgraded === u && [-7, -21, -100, -101, -102, -104, -107, -109, -113, -118, -324].includes(code)) { this.upgraded = ''; wc.loadURL(u.replace(/^https:/, 'http:')).catch(() => {}); return; }
      this.error = { kind: code <= -200 && code > -300 ? 'cert' : 'load', code: desc || String(code), url: u }; this.url = u; this.page = ''; this.w.place(); ch();
    });
    wc.on('render-process-gone', (e, d) => { if (d.reason === 'clean-exit' || quitting) return; this.error = { kind: 'crash', code: d.reason, url: this.url }; this.w.place(); ch(); });
    const guard = (e, u, main) => {
      if (/^https?:/i.test(u)) { if (main && shield.phishing(u) && !passed.has(A.host(u))) { e.preventDefault(); this.warn(u); } return; }
      if (/^(about|blob|data|view-source):/i.test(u)) return;
      e.preventDefault(); if (!/^file:/i.test(u)) this.external(u);
    };
    wc.on('will-navigate', (e) => guard(e, e.url, true));
    wc.on('will-redirect', (e, u, same, main) => guard(e, u, main));
    wc.on('will-frame-navigate', (e) => { if (!e.isMainFrame && !isPage(e.url)) { e.preventDefault(); this.external(e.url); } });
    wc.on('will-prevent-unload', (e) => { const r = quitting ? 0 : dialog.showMessageBoxSync(this.w.win, { message: T('Opuścić tę stronę? Wpisane dane mogą przepaść.'), buttons: [T('Opuść'), T('Zostań')], defaultId: 1, cancelId: 1, noLink: true }); if (r === 0) e.preventDefault(); });
    wc.setWindowOpenHandler((d) => {
      if (!/^(https?:|about:blank|blob:)/i.test(d.url) && d.url) { if (!/^(file|data|javascript|chrome):/i.test(d.url)) this.external(d.url); return { action: 'deny' }; }
      if (shield.phishing(d.url) && !passed.has(A.host(d.url))) { this.w.add({ url: d.url }); return { action: 'deny' }; }
      // karta zachowuje związek ze stroną, która ją otworzyła – potrzebne np. przy „Zaloguj się przez Google”
      return { action: 'allow', createWindow: (o) => { const t = new Tab(this.w); t.page = ''; this.w.tabs.splice(this.w.tabs.indexOf(this) + 1, 0, t); const c = t.make(o); if (d.disposition !== 'background-tab') this.w.select(t.id); ch(); return c; } };
    });
    wc.on('close', () => this.w.close(this.id)); wc.on('destroyed', () => { if (!this.dead) this.w.close(this.id); });
    wc.on('enter-html-full-screen', () => { this.w.htmlFull = this; this.w.win.setFullScreen(true); this.w.place(); });
    wc.on('leave-html-full-screen', () => { if (this.w.htmlFull === this) { this.w.htmlFull = null; this.w.win.setFullScreen(this.w.userFull); this.w.place(); } });
    wc.on('audio-state-changed', (e) => { this.audible = e.audible; ch(); });
    wc.on('found-in-page', (e, r) => this.w.send('found', { n: r.activeMatchOrdinal, all: r.matches }));
    wc.on('context-menu', (e, p) => this.menu(p)); wc.on('before-input-event', (e, i) => keys(this.w, e, i));
    wc.on('zoom-changed', (e, dir) => this.setZoom(dir === 'in' ? 1 : -1));
    wc.on('login', (e, details, auth, cb) => { e.preventDefault(); this.w.ask({ text: T('Logowanie do {n}', { n: auth.host }), login: true, yes: T('OK'), no: T('Anuluj') }).then((r) => (r && typeof r === 'object' ? cb(String(r.user || ''), String(r.pass || '')) : cb())); });
    wc.on('dom-ready', () => { if (cfg.consent === 'ask' || !cfg.adblock || !/^https?:/.test(wc.getURL()) || siteOff(A.host(wc.getURL()))) return; wc.executeJavaScript(CONSENT.replace('__MODE__', cfg.consent)).catch(() => {}); });
  }
  warn(u) { this.error = { kind: 'danger', code: A.host(u), url: u }; this.page = ''; this.url = u; this.title = A.host(u); this.going = ''; this.w.place(); this.w.changed(); }
  async external(u) { if (this.asking || !/^[a-z][a-z0-9+.-]+:/i.test(u) || /^(javascript|file|data|chrome|devtools|ms-msdt|search-ms|ms-officecmd):/i.test(u)) return; this.asking = true; const yes = await this.w.ask({ text: T('Strona chce otworzyć inny program: {n}', { n: u.split(':')[0] }), yes: T('Otwórz'), no: T('Anuluj') }); this.asking = false; if (yes) shell.openExternal(u).catch(() => {}); }
  go(input) {
    const p = A.parse(input, cfg.engine); if (!p) return;
    this.lazy = ''; this.error = null; this.upgraded = p.upgraded ? p.url : ''; this.page = '';
    if (shield.phishing(p.url) && !passed.has(A.host(p.url))) return this.warn(p.url);
    this.going = p.url; if (!this.url) this.url = p.url; this.make().loadURL(p.url).catch(() => {}); this.w.place(); this.w.changed();
    if (this.w.active === this) this.wc.focus();
  }
  wake() { if (this.lazy) { const u = this.lazy; this.lazy = ''; if (shield.phishing(u) && !passed.has(A.host(u))) this.warn(u); else this.make().loadURL(u).catch(() => {}); } }
  show(page) { this.page = page; if (this.wc) { this.wc.stop(); this.wc.setAudioMuted(true); } this.w.place(); this.w.changed(); }
  setZoom(step) { if (!this.wc) return; this.zoom = step === 0 ? 0 : Math.max(-5, Math.min(7, this.wc.getZoomLevel() + step * 0.5)); this.wc.setZoomLevel(this.zoom); this.w.changed(); }
  async favicon(list) {
    const u = (list || []).find((x) => /^(https?|data):/.test(x)), h = A.host(this.url); if (!u) return;
    if (icons[h] && this.icon) return;
    try {
      let s = u; if (!/^data:/.test(u)) { const r = await this.w.ses.fetch(u, { signal: AbortSignal.timeout(8000) }), type = (r.headers.get('content-type') || 'image/x-icon').split(';')[0]; if (!r.ok || !/^image\//.test(type)) return; const b = Buffer.from(await r.arrayBuffer()); if (b.length > 60000) return; s = `data:${type};base64,${b.toString('base64')}`; }
      if (!/^data:image\//.test(s) || s.length > 90000 || h !== A.host(this.url)) return; this.icon = s; this.w.changed();
      if (!this.w.priv) { icons[h] = s; const k = Object.keys(icons); if (k.length > 400) delete icons[k[0]]; store.save('icons'); }
    } catch { /* bez ikony */ }
  }
  remember() {
    if (this.w.priv || !/^https?:/.test(this.url) || this.error) return;
    const last = history[0]; if (last && last.url === this.url) { last.title = this.title || last.title; last.t = Date.now(); } else history.unshift({ url: this.url.slice(0, 2000), title: this.title, t: Date.now() });
    if (history.length > 8000) history.length = 8000; store.save('history');
  }
  menu(p) {
    const m = [], wc = this.wc, add = (label, click, o) => m.push({ label, click, ...o }), sep = () => { if (m.length && m[m.length - 1].type !== 'separator') m.push({ type: 'separator' }); };
    if (/^https?:/.test(p.linkURL)) { add(T('Otwórz link w nowej karcie'), () => this.w.add({ url: p.linkURL, back: true, after: this })); add(T('Otwórz link w oknie prywatnym'), () => openWindow({ priv: true, urls: [p.linkURL] })); add(T('Kopiuj adres linku'), () => clipboard.writeText(p.linkURL)); sep(); }
    if (p.mediaType === 'image' && p.srcURL) { add(T('Zapisz obraz'), () => wc.downloadURL(p.srcURL)); add(T('Kopiuj obraz'), () => wc.copyImageAt(p.x, p.y)); sep(); }
    for (const s of p.dictionarySuggestions || []) add(s, () => wc.replaceMisspelling(s)); sep();
    if (p.isEditable) { m.push({ label: T('Cofnij'), role: 'undo' }, { label: T('Wytnij'), role: 'cut', enabled: p.editFlags.canCut }); }
    if (p.isEditable || p.selectionText) m.push({ label: T('Kopiuj'), role: 'copy', enabled: p.editFlags.canCopy });
    if (p.isEditable) m.push({ label: T('Wklej'), role: 'paste' }, { label: T('Zaznacz wszystko'), role: 'selectAll' });
    const sel = p.selectionText.trim().replace(/\s+/g, ' ').slice(0, 300); if (sel) add(T('Wyszukaj „{n}”', { n: sel.length > 30 ? sel.slice(0, 30) + '…' : sel }).replace(/&/g, '&&'), () => this.w.add({ url: A.search(sel, cfg.engine), after: this }));
    if (!m.length || (m.length === 1 && m[0].type)) { m.length = 0; add(T('Wstecz'), () => wc.navigationHistory.goBack(), { enabled: wc.navigationHistory.canGoBack() }); add(T('Dalej'), () => wc.navigationHistory.goForward(), { enabled: wc.navigationHistory.canGoForward() }); add(T('Odśwież'), () => wc.reload()); sep(); add(T('Zapisz stronę jako PDF'), () => this.pdf()); add(T('Drukuj'), () => wc.print()); }
    sep(); add(T('Narzędzia dla programistów'), () => wc.inspectElement(p.x, p.y));
    Menu.buildFromTemplate(m).popup({ window: this.w.win });
  }
  async pdf() { if (!this.wc || this.page || this.error) return; try { const f = freeName(saveDir(), (this.title || A.host(this.url) || 'strona').slice(0, 100) + '.pdf'); fs.writeFileSync(f, await this.wc.printToPDF({ printBackground: true })); say(T('Zapisano: {n}', { n: path.basename(f) }), this.w); } catch (e) { say(T('Przerwane') + ': PDF', this.w); } }
  state() {
    const n = this.wc && this.wc.navigationHistory;
    return { id: this.id, url: this.page ? '' : this.going || this.url, title: this.title, icon: this.page ? '' : this.icon, page: this.page, error: this.error, loading: !!this.loading && !this.page, audible: !!this.audible, muted: !!this.muted, blocked: this.blocked, back: !!n && (this.page ? !!this.url : n.canGoBack()), forward: !!n && !this.page && n.canGoForward(), zoom: Math.round(Math.pow(1.2, this.zoom) * 100), off: siteOff(A.host(this.url)), marked: bookmarks.some((b) => b.url === this.url) };
  }
  destroy() { this.dead = true; if (this.view) { try { this.w.win.contentView.removeChildView(this.view); } catch { /* okno zamykane */ } if (this.wc) this.wc.close({ waitForBeforeUnload: false }); this.view = null; } }
}
const CONSENT = fs.readFileSync(path.join(__dirname, 'lib', 'consent.js'), 'utf8');

/* ───── okno ───── */
class Win {
  constructor({ priv = false, bounds } = {}) {
    this.priv = priv; this.tabs = []; this.closed = []; this.rect = { x: 0, y: 132, width: 1280, height: 600 }; this.over = false; this.userFull = false;
    this.ses = prepare(session.fromPartition(priv ? 'private-' + nextId++ : 'persist:web'), priv);
    this.win = new BaseWindow({ width: 1280, height: 820, minWidth: 480, minHeight: 420, ...bounds, title: I18N.APP[lang], backgroundColor: priv ? '#241b33' : '#eef1f6', icon: path.join(__dirname, 'build', 'icon.png'), autoHideMenuBar: true });
    this.ui = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload-ui.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
    this.ui.setBackgroundColor('#00000000'); this.win.contentView.addChildView(this.ui);
    const c = this.ui.webContents; c.setUserAgent(FULL_UA);
    c.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) this.add({ url }); return { action: 'deny' }; });
    c.on('will-navigate', (e) => { if (e.url.split(/[?#]/)[0] !== UI) e.preventDefault(); }); c.on('before-input-event', (e, i) => keys(this, e, i));
    c.on('context-menu', (e, p) => { if (p.isEditable) Menu.buildFromTemplate([{ label: T('Wytnij'), role: 'cut' }, { label: T('Kopiuj'), role: 'copy' }, { label: T('Wklej'), role: 'paste' }, { label: T('Zaznacz wszystko'), role: 'selectAll' }]).popup({ window: this.win }); });
    c.loadURL(UI + (priv ? '?private=1' : ''));
    this.win.on('resize', () => this.place()); this.win.on('enter-full-screen', () => this.place());
    this.win.on('leave-full-screen', () => { this.userFull = false; if (this.htmlFull && this.htmlFull.wc) this.htmlFull.wc.executeJavaScript('document.exitFullscreen&&document.exitFullscreen()').catch(() => {}); this.htmlFull = null; this.place(); this.changed(); });
    this.win.on('close', () => { if (!priv && [...wins].filter((w) => !w.priv).length === 1) saveSession(this); });
    this.win.on('closed', () => { wins.delete(this); for (const t of this.tabs) t.destroy(); for (const [id, a] of asks) if (a.w === this) { asks.delete(id); a.done(null); } if (!this.ui.webContents.isDestroyed()) this.ui.webContents.close({ waitForBeforeUnload: false }); if (priv) { this.ses.clearStorageData().catch(() => {}); for (let i = downloads.length; i--;) if (downloads[i].priv && ![...wins].some((w) => w.priv)) downloads.splice(i, 1); } if (!wins.size) app.quit(); });
    wins.add(this); this.place();
  }
  get active() { return this.tabs.find((t) => t.id === this.activeId); }
  send(name, data) { if (this.ui.webContents.isDestroyed()) return; if (name === 'focus-address' || name === 'find') this.ui.webContents.focus(); this.ui.webContents.send('ui', name, data); }
  add({ url, page, back, after, lazy, title } = {}) {
    const t = new Tab(this, { page, lazy, title }), i = after ? this.tabs.indexOf(after) + 1 : 0; if (i) this.tabs.splice(i, 0, t); else this.tabs.push(t);
    if (!back && !lazy) this.select(t.id); if (url) t.go(url); else if (!back && !lazy) this.send('focus-address'); this.changed(); return t;
  }
  select(id) { const t = this.tabs.find((x) => x.id === id); if (!t) return; this.activeId = id; t.wake(); this.place(); this.changed(); this.send('selected'); if (t.wc && !t.page && !t.error) t.wc.focus(); else this.ui.webContents.focus(); }
  close(id) {
    const i = this.tabs.findIndex((t) => t.id === id); if (i < 0) return; const [t] = this.tabs.splice(i, 1);
    if (this.htmlFull === t) { this.htmlFull = null; this.win.setFullScreen(this.userFull); }
    if (/^https?:/.test(t.url)) { this.closed.push({ url: t.url, title: t.title, i }); if (this.closed.length > 25) this.closed.shift(); }
    t.destroy(); if (!this.tabs.length) { if (!this.win.isDestroyed()) this.win.close(); return; }
    if (this.activeId === id) this.select(this.tabs[Math.min(i, this.tabs.length - 1)].id); this.changed();
  }
  place() { // widok karty leży nad interfejsem; gdy otwarte jest menu lub okienko, interfejs (przezroczysty) wychodzi na wierzch
    if (this.win.isDestroyed()) return; const c = this.win.getContentBounds(), a = this.active, full = this.htmlFull && this.htmlFull === a;
    this.ui.setBounds({ x: 0, y: 0, width: c.width, height: c.height });
    for (const t of this.tabs) if (t.view) {
      const on = t === a && !t.page && !t.error; if (t.wc) t.wc.setAudioMuted(!!t.muted || !!t.page);
      if (!on) { if (t.shown) { t.view.setVisible(false); t.shown = false; } continue; }
      const r = full ? { x: 0, y: 0, width: c.width, height: c.height } : this.rect; t.view.setBounds({ x: r.x, y: r.y, width: Math.max(1, Math.min(r.width, c.width)), height: Math.max(1, Math.min(r.height, c.height - r.y)) });
      if (!t.shown) { this.win.contentView.addChildView(t.view); t.view.setVisible(true); t.shown = true; this.top = ''; }
    }
    const want = this.over && !full ? 'ui' : 'page'; if (this.top !== want) { this.top = want; this.win.contentView.addChildView(want === 'ui' || !a || !a.shown ? this.ui : a.view); }
  }
  changed() { if (this.timer) return; this.timer = setTimeout(() => { this.timer = 0; if (this.win.isDestroyed()) return; const a = this.active; this.win.setTitle((a && !a.page && a.title ? a.title + ' – ' : '') + I18N.APP[lang]); this.send('state', { tabs: this.tabs.map((t) => t.state()), active: this.activeId, full: this.userFull, blocked: cfg.blocked, adblock: cfg.adblock, canReopen: this.closed.length > 0 }); }, 30); }
  ask(o) { return new Promise((done) => { if (this.win.isDestroyed()) return done(null); const id = nextId++; asks.set(id, { w: this, done }); this.send('ask', { id, ...o }); }); }
}
function saveSession(w) { store.set('session', cfg.restore ? w.tabs.filter((t) => /^https?:/.test(t.url)).map((t) => ({ url: t.url, title: t.title, on: t.id === w.activeId })) : []); }
function openWindow({ priv = false, urls = [], restore = false } = {}) {
  const w = new Win({ priv });
  if (restore && !priv && cfg.restore) { const s = store.get('session', []); let on = null; for (const x of s.slice(0, 100)) if (x && /^https?:/.test(x.url)) { const t = w.add({ lazy: x.url, title: String(x.title || '') }); if (x.on) on = t; } if (w.tabs.length && !urls.length) w.select((on || w.tabs[0]).id); }
  for (const u of urls) w.add({ url: u }); if (!w.tabs.length) w.add({ page: 'home' });
  return w;
}

/* ───── skróty klawiszowe ───── */
function keys(w, e, i) {
  if (i.type !== 'keyDown' || w.win.isDestroyed()) return; const c = i.control || i.meta, s = i.shift, a = w.active, k = i.key.toLowerCase(), wc = a && !a.page && a.wc;
  let f = null;
  if (c && !i.alt) {
    if (k === 't') f = () => (s ? reopen(w) : w.add()); else if (k === 'w') f = () => a && w.close(a.id); else if (k === 'n') f = () => openWindow({ priv: s });
    else if (k === 'l') f = () => w.send('focus-address'); else if (k === 'r') f = () => reload(a, s); else if (k === 'f' && !s) f = () => w.send('find'); else if (k === 'd' && !s) f = () => mark(w);
    else if (k === 'h' && !s) f = () => toPage(w, 'history'); else if (k === 'j' && !s) f = () => toPage(w, 'downloads'); else if (k === 'b' && !s) f = () => toPage(w, 'bookmarks'); else if (k === 'p' && !s) f = () => wc && wc.print(); else if (k === 'i' && s) f = () => wc && wc.toggleDevTools();
    else if (k === 'tab') f = () => { const n = w.tabs.length, x = w.tabs.indexOf(a); w.select(w.tabs[(x + (s ? n - 1 : 1)) % n].id); };
    else if (/^[1-9]$/.test(k)) f = () => { const t = k === '9' ? w.tabs[w.tabs.length - 1] : w.tabs[k - 1]; if (t) w.select(t.id); };
    else if (k === '=' || k === '+') f = () => a && a.setZoom(1); else if (k === '-') f = () => a && a.setZoom(-1); else if (k === '0') f = () => a && a.setZoom(0);
  } else if (i.alt && !c) { if (k === 'arrowleft') f = () => nav(a, -1); else if (k === 'arrowright') f = () => nav(a, 1); else if (k === 'home') f = () => a && a.show('home'); else if (k === 'd') f = () => w.send('focus-address'); }
  else if (k === 'f5') f = () => reload(a, s); else if (k === 'f11') f = () => toggleFull(w); else if (k === 'f12') f = () => wc && wc.toggleDevTools(); else if (k === 'f6') f = () => w.send('focus-address');
  if (f) { e.preventDefault(); if (!i.isAutoRepeat || k === 'tab' || k === '=' || k === '-') f(); }
}
const toggleFull = (w) => { w.userFull = !w.userFull; w.win.setFullScreen(w.userFull); w.changed(); };
const reopen = (w) => { const x = w.closed.pop(); if (x) { const t = w.add({ url: x.url }); w.tabs.splice(w.tabs.indexOf(t), 1); w.tabs.splice(x.i, 0, t); w.changed(); } };
function nav(t, d) { if (!t) return; if (t.page && d < 0 && t.url && t.wc) { t.page = ''; t.w.place(); t.w.changed(); return; } const n = t.wc && t.wc.navigationHistory; if (!n) return; if (t.error && d < 0 && t.error.kind === 'danger') { t.error = null; t.url = t.wc.getURL(); if (!t.url) t.page = 'home'; t.w.place(); t.w.changed(); return; } if (d < 0 ? n.canGoBack() : n.canGoForward()) { t.error = null; d < 0 ? n.goBack() : n.goForward(); } }
function reload(t, hard) { if (!t || t.page) return; if (t.error) { const u = t.error.url; t.error = null; if (t.wc && !t.wc.isCrashed()) t.go(u); else { if (t.wc) t.wc.reload(); else t.go(u); t.w.place(); t.w.changed(); } return; } if (t.wc) hard ? t.wc.reloadIgnoringCache() : t.wc.reload(); }
function toPage(w, page) { const a = w.active; if (a && a.page) { a.show(page); } else { const t = w.tabs.find((x) => x.page === page); if (t) w.select(t.id); else w.add({ page }); } }
function mark(w) { const t = w.active; if (!t || t.page || !/^https?:/.test(t.url)) return; const i = bookmarks.findIndex((b) => b.url === t.url); if (i >= 0) bookmarks.splice(i, 1); else bookmarks.unshift({ url: t.url, title: t.title || A.host(t.url), t: Date.now() }); store.save('bookmarks'); for (const x of wins) { x.changed(); x.send('lists'); } }

/* ───── polecenia interfejsu ───── */
const pick = (x) => ({ url: x.url, title: x.title || A.host(x.url), t: x.t, icon: icons[A.host(x.url)] || '' });
const COMMANDS = {
  hello: (w, l) => { if (I18N.CODES.includes(l)) lang = l; w.changed(); return { engines: Object.fromEntries(Object.entries(A.ENGINES).map(([k, v]) => [k, v[0]])), cfg: publicCfg(), downloads: publicDownloads(w.priv), update: updateTo, version: app.getVersion() }; },
  lang: (w, l) => { if (I18N.CODES.includes(l)) lang = l; for (const x of wins) x.changed(); },
  rect: (w, r) => { if (r && ['x', 'y', 'width', 'height'].every((k) => Number.isFinite(r[k]) && r[k] >= 0 && r[k] < 20000)) { const z = w.ui.webContents.getZoomFactor(); w.rect = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.round(v * z)])); w.place(); } },
  over: (w, on) => { w.over = !!on; w.place(); if (on) w.ui.webContents.focus(); },
  focus: (w) => w.ui.webContents.focus(),
  page: (w) => { const a = w.active; if (a && a.wc && !a.page && !a.error) a.wc.focus(); },
  go: (w, s) => { let t = w.active; if (!t) t = w.add(); t.go(s); }, open: (w, u) => { if (/^https?:/i.test(u)) w.add({ url: u, after: w.active }); },
  'new': (w) => { w.add(); }, close: (w, id) => w.close(id), select: (w, id) => w.select(id), reopen: (w) => reopen(w),
  others: (w, id) => { for (const t of [...w.tabs]) if (t.id !== id) w.close(t.id); },
  copy: (w, id) => { const t = w.tabs.find((x) => x.id === id); if (t) { if (t.url && !t.page) w.add({ url: t.url, after: t }); else w.add({ page: t.page }); } },
  mute: (w, id) => { const t = w.tabs.find((x) => x.id === id); if (t) { t.muted = !t.muted; w.place(); w.changed(); } },
  move: (w, id, to) => { const i = w.tabs.findIndex((t) => t.id === id); if (i < 0 || !Number.isInteger(to)) return; const [t] = w.tabs.splice(i, 1); w.tabs.splice(Math.max(0, Math.min(to, w.tabs.length)), 0, t); w.changed(); },
  back: (w) => nav(w.active, -1), forward: (w) => nav(w.active, 1), reload: (w) => reload(w.active), stop: (w) => { const t = w.active; if (t && t.wc) { t.wc.stop(); t.going = ''; w.changed(); } },
  show: (w, p) => { if (p === 'home') { if (w.active) w.active.show('home'); } else if (['bookmarks', 'history', 'downloads'].includes(p)) toPage(w, p); },
  mark: (w) => mark(w), window: (w, priv) => { openWindow({ priv: !!priv }); }, full: (w) => toggleFull(w),
  print: (w) => { const t = w.active; if (t && t.wc && !t.page) t.wc.print(); }, pdf: (w) => { if (w.active) return w.active.pdf(); }, devtools: (w) => { const t = w.active; if (t && t.wc && !t.page) t.wc.openDevTools(); }, zoom: (w, s) => { if (w.active && [-1, 0, 1].includes(s)) w.active.setZoom(s); },
  find: (w, s, o) => { const t = w.active; if (!t || !t.wc) return; if (!s) t.wc.stopFindInPage('clearSelection'); else t.wc.findInPage(String(s).slice(0, 500), { forward: !o || o.forward !== false, findNext: !!(o && o.first) }); },
  proceed: (w) => { const t = w.active; if (t && t.error && t.error.kind === 'danger') { passed.add(A.host(t.error.url)); t.go(t.error.url); } },
  answer: (w, id, v) => { const a = asks.get(id); if (a && a.w === w) { asks.delete(id); a.done(v === true || v === false || v === null ? v : v && typeof v === 'object' ? { user: String(v.user || ''), pass: String(v.pass || '') } : null); } },
  suggest: (w, q) => { q = String(q || '').trim().toLowerCase(); if (!q) return []; const seen = new Set(), out = []; const words = q.split(/\s+/); for (const [list, star] of [[bookmarks, true], [w.priv ? [] : history, false]]) for (const x of list) { if (out.length >= 6) break; const s = (x.title + ' ' + x.url).toLowerCase(), key = x.url.replace(/[#/]+$/, ''); if (!seen.has(key) && words.every((v) => s.includes(v))) { seen.add(key); out.push({ ...pick(x), star }); } } return out; },
  home: (w) => { const n = new Map(); if (!w.priv) for (const x of history.slice(0, 3000)) { let o; try { o = new URL(x.url).origin; } catch { continue; } const e = n.get(o) || { url: o + '/', title: A.host(x.url), n: 0 }; e.n++; n.set(o, e); } return { marks: bookmarks.slice(0, 24).map(pick), top: [...n.values()].sort((a, b) => b.n - a.n).slice(0, 12).map(pick), blocked: cfg.blocked }; },
  bookmarks: () => bookmarks.map(pick), history: (w, q) => { q = String(q || '').toLowerCase(); return history.filter((x) => !q || (x.title + ' ' + x.url).toLowerCase().includes(q)).slice(0, 500).map(pick); },
  unmark: (w, u) => { const i = bookmarks.findIndex((b) => b.url === u); if (i >= 0) bookmarks.splice(i, 1); store.save('bookmarks'); w.changed(); }, forget: (w, u, t) => { const i = history.findIndex((x) => x.url === u && x.t === t); if (i >= 0) history.splice(i, 1); store.save('history'); },
  clear: async (w, what) => {
    if (what === 'history') { history.length = 0; store.save('history'); const inUse = new Set(bookmarks.map((b) => A.host(b.url))); for (const k in icons) if (!inUse.has(k)) delete icons[k]; store.save('icons'); store.set('session', []); for (const x of wins) { x.closed = []; x.changed(); } }
    if (what === 'cookies') { const s = session.fromPartition('persist:web'); await s.clearStorageData(); await s.clearCache(); await s.clearAuthCache(); }
    return true;
  },
  download: (w, act, id) => {
    const i = downloads.findIndex((d) => d.id === id), d = downloads[i], l = liveDownloads.get(id); if (!d) return;
    if (act === 'pause' && l) l.item.pause(); if (act === 'resume' && l) l.item.resume(); if (act === 'cancel' && l) l.item.cancel();
    if (act === 'remove' && !l) { downloads.splice(i, 1); keepDownloads(); } if (act === 'folder') shell.showItemInFolder(d.path);
    if (act === 'open' && d.state === 'done') { if (RISKY.test(d.path)) w.ask({ text: d.name + '\n' + T('Ten plik może uruchomić program na komputerze. Otwórz go tylko, jeśli ufasz stronie, z której pochodzi.'), yes: T('Otwórz'), no: T('Anuluj') }).then((y) => { if (y) shell.openPath(d.path); }); else shell.openPath(d.path); }
    tell('downloads', true);
  },
  cfg: (w, k, v) => { if (k === 'engine' && Object.hasOwn(A.ENGINES, v)) cfg.engine = v; if (k === 'consent' && ['reject', 'ask', 'accept'].includes(v)) cfg.consent = v; if ((k === 'adblock' || k === 'restore') && typeof v === 'boolean') cfg[k] = v; if (k === 'perm' && typeof v === 'string') delete cfg.perms[v]; store.save('settings'); for (const x of wins) x.changed(); return publicCfg(); },
  site: (w, h, block) => { h = String(h || '').replace(/^www\./, '').toLowerCase(); if (!/^[\p{L}\p{N}.:[\]_-]+$/u.test(h)) return publicCfg(); cfg.off = block ? cfg.off.filter((x) => !(h === x || h.endsWith('.' + x))) : [...new Set([...cfg.off, h])]; store.save('settings'); const t = w.active; if (t && t.wc && !t.page && A.host(t.url) === h) t.wc.reload(); w.changed(); return publicCfg(); },
  lists: async () => { await shield.refresh(true); return publicCfg(); },
  setDefault: () => { if (process.platform === 'win32') shell.openExternal('ms-settings:defaultapps?registeredAppMachine=' + encodeURIComponent('Web Browser by Paker')); else { app.setAsDefaultProtocolClient('http'); app.setAsDefaultProtocolClient('https'); say(T('Gotowe')); } },
};
const publicCfg = () => ({ engine: cfg.engine, adblock: cfg.adblock, consent: cfg.consent, restore: cfg.restore, off: cfg.off, perms: Object.keys(cfg.perms), lists: shield.date() });
ipcMain.handle('ui', (e, cmd, ...a) => { const w = [...wins].find((x) => x.ui.webContents === e.sender); if (!w || !e.senderFrame || e.senderFrame !== e.sender.mainFrame || e.senderFrame.url.split(/[?#]/)[0] !== UI || !Object.hasOwn(COMMANDS, cmd)) return null; return COMMANDS[cmd](w, ...a); });
const pageFrame = (e) => { const f = e.senderFrame; return f && tabOf(e.sender.id) ? f : null; };
ipcMain.on('shield-start', (e) => { let r = null; try { const f = pageFrame(e); if (f) r = shield.start(f.url, f === e.sender.mainFrame ? f.url : f.top && f.top.url); } catch (x) { console.warn('Blokada:', x.message); } e.returnValue = r; });
ipcMain.handle('shield-dom', (e, dom) => { try { const f = pageFrame(e); return f ? shield.generic(f.url, f === e.sender.mainFrame ? f.url : f.top && f.top.url, dom) : ''; } catch { return ''; } });

/* ───── start ───── */
const urlsFrom = (argv) => argv.slice(1).filter((a) => typeof a === 'string' && !a.startsWith('-')).map((a) => (/^https?:\/\//i.test(a) ? a : /\.(html?|pdf|svg|xhtml)$/i.test(a) && path.isAbsolute(a) && fs.existsSync(a) ? pathToFileURL(a).href : '')).filter(Boolean);
async function fetchText(url) { const r = await session.fromPartition('filter-lists').fetch(url, { signal: AbortSignal.timeout(60000), credentials: 'omit', cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }
async function checkUpdate() { try { const v = JSON.parse(await fetchText(`https://api.github.com/repos/${REPO}/releases/latest`)).tag_name.replace(/^v/, ''), n = (s) => s.split('.').reduce((a, x) => a * 1000 + (+x || 0), 0); if (/^\d+\.\d+\.\d+$/.test(v) && n(v) > n(app.getVersion())) { updateTo = v; for (const w of wins) w.send('update', v); } } catch { /* bez sieci */ } }
if (!app.requestSingleInstanceLock()) app.quit();
else {
  Menu.setApplicationMenu(null);
  app.on('second-instance', (e, argv) => { const u = urlsFrom(argv), w = [...wins].reverse().find((x) => !x.priv); if (argv.includes('--private')) return void openWindow({ priv: true, urls: u }); if (!w) return void openWindow({ urls: u }); if (w.win.isMinimized()) w.win.restore(); w.win.focus(); u.forEach((x) => w.add({ url: x })); if (!u.length) w.add(); });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => { quitting = true; const w = [...wins].reverse().find((x) => !x.priv); if (w) saveSession(w); store.flushAll(); });
  app.on('will-quit', () => { cfg.blocked = Math.round(cfg.blocked); store.save('settings'); store.flushAll(); });
  // Nieprawidłowy certyfikat zawsze zatrzymuje stronę – nie ma obejścia.
  app.on('certificate-error', (e, wc, url, err, cert, cb) => { e.preventDefault(); cb(false); });
  app.whenReady().then(() => {
    lang = I18N.code(app.getLocale());
    shield = require('./lib/shield').create({ dir: app.getPath('userData'), fetchText, enabled: () => cfg.adblock, cookies: () => cfg.consent === 'reject', isOff: siteOff, onBlocked: (id, url) => { cfg.blocked++; store.save('settings'); const t = tabOf(id); if (t) { t.blocked++; if (TEST) (t.log = t.log || []).push(url); t.w.changed(); } } });
    openWindow({ urls: urlsFrom(process.argv), restore: true, priv: process.argv.includes('--private') });
    if (!process.env.PAKER_TEST_OFFLINE) { setTimeout(() => shield.refresh(), 1500); setInterval(() => shield.refresh(), 3600e3); setTimeout(checkUpdate, 8000); setInterval(checkUpdate, 12 * 3600e3); }
  });
}
module.exports = { wins, openWindow, shield: () => shield, cfg, store };
