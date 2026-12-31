'use strict';
// Bezpieczna Przeglądarka by Paker – program na Windows i Linuksa (Electron, silnik Chromium).
// Każda karta to osobny widok bez dostępu do programu. Interfejs (ui/) to jedyna strona, która może wydawać polecenia.
const { app, BaseWindow, WebContentsView, Menu, clipboard, dialog, ipcMain, session, shell, powerMonitor, Notification, nativeImage } = require('electron');
const fs = require('fs'), path = require('path'), { execFile } = require('child_process');
const { pathToFileURL } = require('url');
const A = require('./lib/address'), I18N = require('./ui/i18n'), G = require('./lib/guard'), F = require('./lib/family'), L = require('./lib/lists');

// Złodzieje sesji uruchamiają przeglądarkę ofiary z otwartym portem debugowania i czytają z niej ciasteczka. Tu to nie zadziała.
if (['remote-debugging-port', 'remote-debugging-pipe', 'remote-debugging-address', 'remote-allow-origins', 'inspect', 'inspect-brk', 'load-extension', 'disable-web-security'].some((x) => app.commandLine.hasSwitch(x))) { console.error('Niedozwolony przełącznik'); process.exit(3); }

const TEST = process.env.PAKER_TEST_DIR; // testy: osobny folder danych
if (TEST) { app.setPath('userData', TEST); app.setPath('desktop', TEST); }
// Wersja przenośna: gdy obok programu jest folder „Dane” z plikiem portable.txt, wszystko (dane i pobrane pliki) zostaje w folderze programu.
const HOME = path.dirname(process.execPath), PORTABLE = !TEST && process.platform === 'win32' && app.isPackaged && (() => { try { const d = path.join(HOME, 'Dane'); fs.accessSync(path.join(d, 'portable.txt')); fs.writeFileSync(path.join(d, 'zapis.tmp'), ''); fs.unlinkSync(path.join(d, 'zapis.tmp')); return d; } catch { return ''; } })();
if (PORTABLE) { app.setPath('userData', PORTABLE); app.setPath('desktop', HOME); }
const os = require('os'), OLD = require('./package.json').old === true || !!process.env.PAKER_OLD, WIN = process.platform === 'win32' ? +os.release().split('.')[0] : 0; // OLD: wydanie na starsze systemy Windows; WIN: 5 = XP, 6 = Vista–8.1, 10 = 10 i 11
const UI = pathToFileURL(path.join(__dirname, 'ui', 'index.html')).href;
const REPO = 'jkusa87-art/Web-Browser-by-Paker';
const store = require('./lib/store')(app.getPath('userData'));
const saveDir = require('./lib/paker-folder')('Przeglądarka Internetowa', 'Web Browser');
const DEFAULTS = { engine: 'google', adblock: true, consent: 'reject', restore: true, off: [], perms: {}, blocked: 0, guard: true, social: true, socialAds: true, socialBar: false, marksBar: true, fbBox: true, fbMoved: false, cookies3: true, dns: 'quad9', passwords: true, pwNever: [], oldWarned: false, wall: '', sleep: 'auto', family: false, familyAllow: [], familyBlock: [] };
const cfg = store.get('settings', {}); for (const k in DEFAULTS) if (typeof cfg[k] !== typeof DEFAULTS[k]) cfg[k] = structuredClone(DEFAULTS[k]);
if (cfg.cookies3) app.commandLine.appendSwitch('enable-features', 'ForceThirdPartyCookieBlockingEnabled'); // obce ciasteczka blokuje sam silnik; ciasteczka partycjonowane (osobne dla każdej strony) działają dalej
const bookmarks = store.get('bookmarks', []), history = store.get('history', []), downloads = store.get('downloads', []), icons = store.get('icons', {}), pins = store.get('pins', []), PIN = require('./lib/pins'), MARKS = require('./lib/marks'), IMPORT = require('./lib/importer'), PROG = require('./lib/programy'), OKNA = require('./lib/okna');
const vaultFile = path.join(app.getPath('userData'), 'vault.json'), vault = require('./lib/vault')(vaultFile), VAULT = vault.exists(); // sejf włącza się przy starcie programu
const P = require('./lib/passwords'), pw = P.create(path.join(app.getPath('userData'), 'passwords.json'));
const family = F.create({ config: () => cfg });
/* ikona należy do adresu strony; pod jednym adresem pakersoft.com i github.io jest wiele programów, więc tam liczy się też folder */
const iconKey = (u) => { const h = A.host(u); if (h !== 'pakersoft.com' && !/\.github\.io$/.test(h)) return h; try { return (h + '/' + new URL(u).pathname.split('/')[1]).replace(/\/$/, ''); } catch { return h; } };
let lang = I18N.code(app.getLocale()), shield, updateTo = '', nextId = 1, quitting = false;
const T = (k, v) => I18N.t(lang, k, v);
const plain = (w) => !w.priv && !w.app; // zwykłe okno przeglądarki (nie prywatne i nie okno programu)
const wins = new Set(), liveDownloads = new Map(), asks = new Map(), passed = new Set();

// Strony dostają zwykły identyfikator Chromium; nazwa programu i Electrona psuje działanie części stron.
const FULL_UA = app.userAgentFallback; // strona logowania Google odrzuca program, który podaje się za Chrome; gdy przedstawiamy się pełną, prawdziwą nazwą, wpuszcza
const GOOGLE = new RegExp('^accounts\\.(google|youtube)\\.(com' + (process.env.PAKER_TEST_DIR ? '|test' : '') + ')$');
app.userAgentFallback = FULL_UA.replace(/\s\S*(web-browser-by-paker|WebBrowserbyPaker)\/\S+/i, '').replace(/\sElectron\/\S+/, '');

const cards = (w) => (w.side ? [...w.tabs, w.side.tab] : w.tabs); // karty okna razem z programem w panelu bocznym
const winOf = (wc) => { for (const w of wins) if (w.ui.webContents === wc || cards(w).some((t) => t.wc === wc)) return w; return null; };
const tabOf = (id) => { for (const w of wins) for (const t of cards(w)) if (t.wcId === id) return t; return null; };
const siteOff = (h) => { h = String(h || '').replace(/^www\./, ''); return cfg.off.some((x) => h === x || h.endsWith('.' + x)); };
const isPage = (u) => /^(https?|file|view-source|blob|data|about):/i.test(u || '');

/* ───── oszustwa i tryb rodzinny ───── */
let cert = new Set(), threats = new Set(), guardDate = 0;
const gfile = (n) => path.join(app.getPath('userData'), 'guard', n);
const readList = (n) => { try { return fs.readFileSync(gfile(n), 'utf8'); } catch { return ''; } };
function loadGuard() { const c = F.parse(readList('cert.txt')), t = [0, 1].flatMap((i) => F.parse(readList(`threat-${i}.txt`))); if (c.length) cert = new Set(c); if (t.length) threats = new Set(t); try { guardDate = fs.statSync(gfile('cert.txt')).mtimeMs; } catch { guardDate = 0; } if (cfg.family) family.load(F.LISTS.map((x, i) => readList(`family-${i}.txt`))); }
async function refreshGuard(force) {
  const want = [[L.CERT, 'cert.txt', 100]].concat(L.THREATS.map((u, i) => [u, `threat-${i}.txt`, 1000])); if (cfg.family) want.push(...F.LISTS.map((u, i) => [u, `family-${i}.txt`, 10])); fs.mkdirSync(gfile('.'), { recursive: true });
  const due = want.filter(([, n]) => { try { return force || Date.now() - fs.statSync(gfile(n)).mtimeMs > (n === 'cert.txt' ? 1 : 12) * 3600e3; } catch { return true; } }); // lista CERT co godzinę: nowe strony oszustów żyją krótko
  let got = 0; for (const [src, n, min] of due) for (const u of F.mirrors(src)) try { const s = await fetchText(u); if (F.parse(s).length < min) throw new Error('za krótka lista'); fs.writeFileSync(gfile(n), s); got++; break; } catch (e) { console.warn('Lista', n, e.message); } if (got) loadGuard();
}
/* Powód zatrzymania strony albo null. Decyzja „otwórz mimo to” działa do zamknięcia programu i nie dotyczy trybu rodzinnego. */
function danger(url) {
  if (!/^https?:/i.test(url || '')) return null; if (family.blocked(url)) return { why: 'family' }; const h = A.host(url); if (!cfg.guard || passed.has(h)) return null;
  if (F.has(cert, h)) return { why: 'cert' }; const a = G.address(url); if (a && a.official) return null; if (F.has(threats, h)) return { why: 'list' }; return a && a.kind === 'fake' ? { why: 'fake', name: a.name } : null;
}
function gate(d) { // ostatnia kontrola: obejmuje też Wstecz, przekierowania, ramki i pliki
  const main = d.resourceType === 'mainFrame'; if (!main && !cfg.family && d.resourceType !== 'subFrame' && d.resourceType !== 'script' && d.resourceType !== 'other') return false;
  const x = danger(d.url); if (!x) { const t = main && d.method === 'GET' && tabOf(d.webContentsId); if (!t || !t.stray(d.url)) return false; t.moving = true; setImmediate(() => t.move(d.url)); return true; } if (main) { const t = tabOf(d.webContentsId); if (t) setImmediate(() => t.warn(d.url, x)); } return true;
}
async function parent(w, text) { // prosi o hasło rodzica
  for (let bad = false; ; bad = true) { const r = await w.ask({ text: (bad ? T('Nieprawidłowe hasło') + '\n' : '') + (text || T('Podaj hasło rodzica')), secret: true, yes: T('OK'), no: T('Anuluj') }); if (!r || typeof r !== 'object') return false; if (F.opens(cfg.familyPass, r.pass)) return true; }
}
/* „Fałszywa CAPTCHA”: strona wkłada do schowka polecenie i prosi, by wkleić je w oknie Win+R. Sprawdzamy schowek, gdy okno przeglądarki traci fokus. */
let clipSeen = '', clipOk = '';
const clipFocus = async () => { clipSeen = cfg.guard ? await clipboard.readText() : ''; };
async function clipBlur(w) { if (!cfg.guard) return; const s = await clipboard.readText(); if (!s || s === clipSeen || s === clipOk || !G.command(s)) return; await clipboard.clear(); if (w.win.isDestroyed()) return; w.win.flashFrame(true); w.ask({ text: T('Skopiowano polecenie, które może przejąć komputer, więc usunęliśmy je ze schowka. Nie wklejaj go nigdzie, nawet jeśli strona o to prosi.') + '\n\n' + s.slice(0, 200), safe: true, yes: T('Rozumiem'), no: T('Znam to polecenie – przywróć') }).then((y) => { if (y === false) { clipOk = s; clipboard.writeText(s); } }); }

/* ───── sesje ───── */
const webSession = () => session.fromPartition(VAULT ? 'vault' : 'persist:web'); // z sejfem sesja istnieje tylko w pamięci
/* Osobny Facebook: strony firmy Meta mają własną sesję, więc na innych stronach nie widać, kto jest zalogowany. */
const META = new RegExp('(^|\\.)(facebook|instagram|messenger|threads|meta|fbcdn|fbsbx|cdninstagram|fb)\\.(com|net|me' + (TEST ? '|test' : '') + ')$');
const fbSession = () => session.fromPartition(VAULT ? 'vault-facebook' : 'persist:facebook');
const sessionFor = (w, u) => (w.priv ? w.ses : prepare(cfg.fbBox && META.test(A.host(u)) ? fbSession() : webSession()));
const metaCookie = (c) => META.test(String(c.domain || '').replace(/^\./, ''));
async function allCookies() { const web = await vault.read(webSession()); return cfg.fbBox ? web.filter((c) => !metaCookie(c)).concat(await vault.read(fbSession())) : web; }
async function putCookies(list, web, fb) { await vault.write(web, list.filter((c) => !cfg.fbBox || !metaCookie(c))); if (cfg.fbBox) await vault.write(fb, list.filter(metaCookie)); await web.cookies.flushStore(); await fb.cookies.flushStore(); }
async function moveBox(on) { // przenosi zalogowanie na Facebooku między sesjami, żeby nie trzeba było logować się od nowa
  const from = on ? webSession() : fbSession(), to = on ? fbSession() : webSession(), list = (await vault.read(from)).filter(metaCookie);
  await vault.write(to, list); for (const c of list) await from.cookies.remove((c.secure ? 'https://' : 'http://') + c.domain.replace(/^\./, '') + c.path, c.name).catch(() => {}); await from.cookies.flushStore(); await to.cookies.flushStore();
}
/* Szyfrowany DNS: operator nie widzi zapytań o adresy stron. Gdy serwer nie odpowiada, działa zwykły DNS, żeby internet nie przestał działać. */
const DNS = { quad9: 'https://dns.quad9.net/dns-query', cloudflare: 'https://chrome.cloudflare-dns.com/dns-query', adguard: 'https://dns.adguard-dns.com/dns-query' };
function applyDns() { const s = DNS[cfg.dns]; app.configureHostResolver(s ? { secureDnsMode: 'automatic', secureDnsServers: [s] } : { secureDnsMode: 'off' }); }
let vaultDone = false, vaultTimer = 0; const saveVault = async () => { clearTimeout(vaultTimer); vaultTimer = 0; if (vault.unlocked()) vault.save(await allCookies()); };
const ready = new WeakSet();
function prepare(ses, priv) {
  if (ready.has(ses)) return ses; ready.add(ses);
  ses.setUserAgent(app.userAgentFallback);
  ses.registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'preload-page.js') });
  shield.attach(ses);
  ses.on('will-download', (e, item, wc) => {
    const n = item.getFilename(), from = [...item.getURLChain(), item.getURL()].find((u) => danger(u)), kid = cfg.family && RISKY.test(n);
    if (from || kid) { e.preventDefault(); say(from ? T('Zatrzymano niebezpieczne pobieranie: {n}', { n }) : T('Wyłączone w trybie rodzinnym') + ': ' + n, winOf(wc)); const t = wc && tabOf(wc.id); if (t) { t.going = ''; if (!t.seen) { t.url = ''; t.show('home'); } t.w.changed(); } return; }
    startDownload(item, wc, priv);
  });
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
    const live = () => { const t = p === 'media' && tabOf(wc.id); if (t) t.live = true; }; if (known.every((x) => x === true)) { live(); return cb(true); }
    if (known.some((x) => x === false)) return cb(false);
    const yes = await w.ask({ text: T('{n} chce używać: {p}', { n: A.host(o), p: k.map((x) => T(x)).join(', ') }), yes: T('Zezwól'), no: T('Blokuj') });
    if (yes === null) return cb(false); // okno zamknięte bez decyzji: nic nie zapamiętujemy
    perms[o] = perms[o] || {}; k.forEach((x) => { perms[o][x] = !!yes; }); if (!priv) store.save('settings');
    if (yes) live(); cb(!!yes);
  });
  return ses;
}

/* ───── hasła ───── */
let pwTimer = 0; const pwSkip = new Set();
const pwLock = () => { clearTimeout(pwTimer); if (pw.locked()) return; pw.lock(); for (const w of wins) w.send('passwords'); };
const pwTouch = () => { clearTimeout(pwTimer); pwTimer = setTimeout(pwLock, 15 * 60e3); }; // po 15 minutach bez użycia i po zablokowaniu komputera
async function pwOpen(w) {
  if (!pw.locked()) { pwTouch(); return true; }
  if (!pw.exists()) { const r = await w.ask({ text: T('Ustal hasło główne. Zaszyfruje wszystkie zapisane hasła na tym urządzeniu. Zapomnianego hasła głównego nie da się odzyskać.'), secret: true, twice: true, min: 8, yes: T('OK'), no: T('Anuluj') }); if (!r || !r.pass || r.pass.length < 8) return false; if (!pw.exists()) await pw.create(r.pass); }
  else for (let bad = false; pw.locked(); bad = true) { const r = await w.ask({ text: (bad ? T('Nieprawidłowe hasło') + '\n' : '') + T('Podaj hasło główne'), secret: true, yes: T('Odblokuj'), no: T('Anuluj') }); if (!r || typeof r !== 'object') return false; await pw.open(r.pass); }
  pwTouch(); for (const x of wins) x.send('passwords'); return true;
}
let clipPass = ''; const copySecret = async (s) => { clipPass = s; await clipboard.writeText(s); setTimeout(async () => { if (clipPass === s && (await clipboard.readText()) === s) await clipboard.clear(); }, 30000); };
const pwName = (e) => (e.site || e.title) + (e.user ? ' (' + e.user + ')' : '');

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
  downloads.unshift(d); liveDownloads.set(d.id, { d, item, wc });
  const src = item.getURL();
  item.on('updated', (e, s) => { d.got = item.getReceivedBytes(); d.size = item.getTotalBytes(); d.state = s === 'interrupted' ? 'interrupted' : item.isPaused() ? 'paused' : 'progress'; tell('downloads'); });
  item.once('done', (e, s) => {
    liveDownloads.delete(d.id); d.state = s === 'completed' ? 'done' : 'failed'; d.got = item.getReceivedBytes(); d.size = d.size || d.got;
    // Windows ma wiedzieć, że plik jest z internetu (SmartScreen); w trybie prywatnym bez adresu
    if (s === 'completed' && process.platform === 'win32') try { fs.writeFileSync(file + ':Zone.Identifier', '[ZoneTransfer]\r\nZoneId=3\r\n' + (priv || !/^https?:/.test(src) ? '' : 'HostUrl=' + src.replace(/[\r\n]/g, '') + '\r\n')); } catch { /* dysk bez NTFS */ }
    keepDownloads(); tell('downloads'); if (s !== 'completed') say(T('Przerwane') + ': ' + d.name, winOf(wc)); else if (!priv && !TEST && ![...wins].some((x) => x.win.isFocused()) && Notification.isSupported()) { const n = new Notification({ title: T('Pobrano'), body: d.name, silent: true }); n.on('click', () => { const w = winOf(wc) || [...wins][0]; if (w) { w.win.show(); w.win.focus(); toPage(w, 'downloads'); } }); n.show(); }
  });
  tell('downloads', true);
  const t = wc && tabOf(wc.id); if (t) { t.going = ''; if (!t.seen) setImmediate(() => { if (t.w.tabs.length > 1) t.w.close(t.id); else { t.url = ''; t.show('home'); } }); t.w.changed(); } // pusta karta otwarta tylko po to, by coś pobrać
}
/* pobrany plik w programie Paker: nowa karta z programem, a plik wchodzi prosto do niej */
const pakerHome = () => (TEST && process.env.PAKER_TEST_APPS) || PROG.HOME, tempDir = path.join(app.getPath('temp'), 'paker-web-' + process.pid);
async function openIn(w, file, id) {
  if (!fs.existsSync(file)) { say(T('Tego pliku już nie ma na dysku.'), w); return false; }
  const t = w.add({ url: pakerHome() + PROG.APPS[id][0], after: w.active }), ok = !!(t && t.wc) && (await PROG.give(t.wc, id, file, pakerHome())); if (!ok) say(T('Nie udało się otworzyć pliku w tym programie.'), w); return ok;
}
async function pdfIn(w, t, id) { // PDF oglądany w karcie: kopia do folderu tymczasowego, znika po zamknięciu przeglądarki
  try { const r = await (t.ses || w.ses).fetch(t.url, { signal: AbortSignal.timeout(120000) }); if (!r.ok) throw new Error('HTTP ' + r.status); const b = Buffer.from(await r.arrayBuffer()); if (b.subarray(0, 1024).indexOf('%PDF') < 0) throw new Error('to nie PDF'); let n = 'dokument.pdf'; try { n = decodeURIComponent(new URL(t.url).pathname.split('/').pop()).replace(/[^\p{L}\p{N} ._-]/gu, '_').slice(-120) || n; } catch { /* nazwa domyślna */ } if (!/\.pdf$/i.test(n)) n += '.pdf'; fs.mkdirSync(tempDir, { recursive: true }); const f = path.join(tempDir, n); fs.writeFileSync(f, b); return openIn(w, f, id); } catch (e) { say(T('Nie udało się otworzyć pliku w tym programie.'), w); return false; }
}
app.on('will-quit', () => { try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch { /* sprzątnie system */ } });
function keepDownloads() { if (downloads.length > 300) downloads.length = 300; store.set('downloads', downloads.filter((d) => !d.priv && !liveDownloads.has(d.id))); }
const publicDownloads = (priv) => downloads.filter((d) => priv || !d.priv).map((d) => ({ id: d.id, name: d.name, state: d.state, got: d.got, size: d.size, at: d.at, host: A.host(d.url), apps: d.state === 'done' ? PROG.forFile(d.path || d.name) : [] }));
const publisher = (file) => new Promise((done) => { if (process.platform !== 'win32' || WIN < 6) return done(''); execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '$s=Get-AuthenticodeSignature -LiteralPath $env:PAKER_FILE; if($s.Status -eq "Valid"){$s.SignerCertificate.GetNameInfo("SimpleName",$false)}'], { env: { ...process.env, PAKER_FILE: file }, timeout: 15000, windowsHide: true }, (e, out) => done(e ? '' : String(out).trim().slice(0, 120))); });
async function openRisky(w, d) {
  const lines = [d.name, G.disguised(d.name) ? T('Ten plik udaje dokument, a jest programem. Prawie na pewno jest niebezpieczny.') : '']; if (process.platform === 'win32' && /\.(exe|msi|dll|scr|ps1|cat|appx|msix)$/i.test(d.path)) { const p = await publisher(d.path); lines.push(p ? T('Wydawca: {n}', { n: p }) : T('Nieznany wydawca. Takie programy często kradną hasła i zalogowane konta.')); } if (d.url) lines.push(A.host(d.url));
  if (await w.ask({ text: lines.filter(Boolean).join('\n') + '\n\n' + T('Ten plik może uruchomić program na komputerze. Otwórz go tylko, jeśli ufasz stronie, z której pochodzi.'), safe: true, yes: T('Anuluj'), no: T('Otwórz') }) === false) shell.openPath(d.path);
}
let dlTimer = 0;
function tell(what, now) { if (what !== 'downloads') return; const go = () => { dlTimer = 0; for (const w of wins) w.send('downloads', publicDownloads(w.priv)); }; if (now) go(); else if (!dlTimer) dlTimer = setTimeout(go, 250); }
const say = (text, w) => { for (const x of w ? [w] : wins) x.send('toast', text); };

/* ───── karta ───── */
class Tab {
  constructor(w, o = {}) { this.w = w; this.forms = new Map(); this.id = nextId++; this.url = ''; this.title = ''; this.icon = ''; this.page = o.page || 'home'; this.blocked = 0; this.zoom = 0; this.lazy = o.lazy || ''; if (this.lazy) { this.url = this.lazy; this.title = o.title || ''; this.page = ''; this.icon = icons[iconKey(this.url)] || ''; } }
  get wc() { return this.view && !this.view.webContents.isDestroyed() ? this.view.webContents : null; }
  stray(u) { return !this.w.priv && !!this.wc && !this.wc.opener && this.ses !== sessionFor(this.w, u); } // okna logowania otwarte przez stronę zostają w jej sesji
  load(u) { if (this.wc && this.ses !== sessionFor(this.w, u)) this.move(u); else this.make(null, u).loadURL(u).catch(() => {}); }
  move(u, i) { // ta sama karta w innej sesji: nowy widok z dotychczasową historią Wstecz/Dalej
    this.moving = false; const old = this.view, n = this.wc && this.wc.navigationHistory; if (this.dead || !n) return; let list = n.getAllEntries();
    if (i === undefined) { list = list.slice(0, n.getActiveIndex() + 1).filter((x) => x.url && x.url !== 'about:blank'); i = list.length; list.push({ url: u, title: '' }); } u = list[i].url;
    this.view = null; this.shown = false; this.w.win.contentView.removeChildView(old); this.error = null; this.page = ''; this.make(null, u); old.webContents.close({ waitForBeforeUnload: false });
    this.going = u; (list.length > 1 ? this.wc.navigationHistory.restore({ entries: list, index: i }) : this.wc.loadURL(u)).catch(() => {}); this.w.top = ''; this.w.place(); this.w.changed(); if (this.w.active === this) this.wc.focus();
  }
  make(options, u) {
    if (this.wc) return this.wc; if (!options || !this.ses) this.ses = sessionFor(this.w, u);
    this.view = new WebContentsView({ ...options, webPreferences: { ...(options && options.webPreferences), session: this.ses, contextIsolation: true, nodeIntegration: false, sandbox: true, webviewTag: false, plugins: true, nodeIntegrationInSubFrames: true, preload: undefined, spellcheck: true } });
    this.view.setBackgroundColor('#ffffff'); this.typed = new Set(); this.live = false; this.wcId = this.view.webContents.id; this.bind(this.view.webContents); this.w.place(); return this.wc;
  }
  bind(wc) {
    const id = wc.id; wc.setWebRTCIPHandlingPolicy('default_public_interface_only'); // strona nie pozna adresów w sieci domowej ani prawdziwego adresu obok VPN
    const ch = () => this.w.changed();
    wc.on('page-title-updated', (e, t) => { this.title = t; this.remember(); ch(); });
    wc.on('page-favicon-updated', (e, list) => this.favicon(list));
    wc.on('did-start-loading', () => { this.loading = true; ch(); });
    wc.on('did-stop-loading', () => { this.loading = false; ch(); });
    wc.on('did-start-navigation', (d) => { if (d.isMainFrame && !d.isSameDocument) { this.going = d.url; this.blocked = 0; this.signals = null; this.forms.clear(); this.typed.clear(); this.live = false; ch(); } });
    wc.on('did-navigate', (e, u) => { this.seen = true; this.url = u; this.page = ''; this.error = null; const at = wc.navigationHistory, en = at.getEntryAtIndex(at.getActiveIndex()); this.title = (en && en.title) || ''; this.icon = icons[iconKey(u)] || ''; this.going = ''; this.w.place(); this.remember(); ch(); this.offerSoon(); });
    wc.on('did-navigate-in-page', (e, u, main) => { if (main) { this.url = u; this.remember(); ch(); this.offerSoon(); } });
    wc.on('did-fail-load', (e, code, desc, u, main) => {
      if (!main || code === -3 || this.moving || this.wcId !== id || (this.error && this.error.kind === 'danger')) return; this.going = '';
      if (this.upgraded === u && [-7, -21, -100, -101, -102, -104, -107, -109, -113, -118, -324].includes(code)) { this.upgraded = ''; wc.loadURL(u.replace(/^https:/, 'http:')).catch(() => {}); return; }
      this.error = { kind: code <= -200 && code > -300 ? 'cert' : 'load', code: desc || String(code), url: u }; this.url = u; this.page = ''; this.w.place(); ch();
    });
    wc.on('render-process-gone', (e, d) => { if (d.reason === 'clean-exit' || quitting || this.wcId !== id) return; this.error = { kind: 'crash', code: d.reason, url: this.url }; this.w.place(); ch(); });
    const guard = (e, u, main) => {
      if (main && this.leaves(u)) { e.preventDefault(); this.w.host([u]); return; }
      if (/^https?:/i.test(u)) { const x = main && danger(u); if (x) { e.preventDefault(); this.warn(u, x); } return; }
      if (/^(about|blob|data|view-source):/i.test(u)) return;
      e.preventDefault(); if (!/^file:/i.test(u)) this.external(u);
    };
    wc.on('will-navigate', (e) => guard(e, e.url, true));
    wc.on('will-redirect', (e, u, same, main) => guard(e, u, main));
    wc.on('will-frame-navigate', (e) => { if (!e.isMainFrame && !isPage(e.url) && !e.url.startsWith(PDF_VIEW)) { e.preventDefault(); this.external(e.url); } });
    wc.on('will-prevent-unload', (e) => { if (this.napping) { this.napping = false; this.fade = null; this.awake = Date.now(); return; } // strona ma niezapisaną pracę: zostaje obudzona
      const r = quitting ? 0 : dialog.showMessageBoxSync(this.w.win, { message: T('Opuścić tę stronę? Wpisane dane mogą przepaść.'), buttons: [T('Opuść'), T('Zostań')], defaultId: 1, cancelId: 1, noLink: true }); if (r === 0) e.preventDefault(); else if (this.w.stay) this.w.stay(); });
    wc.setWindowOpenHandler((d) => {
      if (!/^(https?:|about:blank|blob:)/i.test(d.url) && d.url) { if (!/^(file|data|javascript|chrome):/i.test(d.url)) this.external(d.url); return { action: 'deny' }; }
      if (danger(d.url)) { this.w.add({ url: d.url }); return { action: 'deny' }; }
      // karta zachowuje związek ze stroną, która ją otworzyła – potrzebne np. przy „Zaloguj się przez Google”
      return { action: 'allow', createWindow: (o) => { const w = this.w.host([]), t = new Tab(w); t.page = ''; t.from = this; t.ses = this.ses; w.tabs.splice(w.tabs.indexOf(this) + 1 || w.tabs.length, 0, t); const c = t.make(o); if (d.disposition !== 'background-tab') w.select(t.id); w.changed(); return c; } };
    });
    wc.on('close', () => { if (this.wcId === id && !this.fade) this.w.close(this.id); }); wc.on('destroyed', () => { if (this.dead || this.wcId !== id) return; if (this.fade && this.fade.id === id) { this.nap = this.fade.nap; this.asleep(); } else this.w.close(this.id); });
    wc.on('enter-html-full-screen', () => { this.w.htmlFull = this; this.w.win.setFullScreen(true); this.w.place(); });
    wc.on('leave-html-full-screen', () => { if (this.w.htmlFull === this) { this.w.htmlFull = null; this.w.win.setFullScreen(this.w.userFull); this.w.place(); } });
    wc.on('unresponsive', () => { this.hung = true; }); wc.on('responsive', () => { this.hung = false; });
    wc.on('audio-state-changed', (e) => { this.audible = e.audible; ch(); });
    wc.on('found-in-page', (e, r) => this.w.send('found', { n: r.activeMatchOrdinal, all: r.matches }));
    wc.on('context-menu', (e, p) => this.menu(p)); wc.on('before-input-event', (e, i) => keys(this.w, e, i));
    wc.on('zoom-changed', (e, dir) => this.setZoom(dir === 'in' ? 1 : -1));
    wc.on('login', (e, details, auth, cb) => { e.preventDefault(); this.w.ask({ text: T('Logowanie do {n}', { n: auth.host }), login: true, yes: T('OK'), no: T('Anuluj') }).then((r) => (r && typeof r === 'object' ? cb(String(r.user || ''), String(r.pass || '')) : cb())); });
    wc.on('dom-ready', () => { if (cfg.consent === 'ask' || !cfg.adblock || !/^https?:/.test(wc.getURL()) || siteOff(A.host(wc.getURL()))) return; wc.executeJavaScript(CONSENT.replace('__MODE__', cfg.consent)).catch(() => {}); });
  }
  /* okno programu nie ma paska adresu, więc inne strony otwierają się w zwykłym oknie, gdzie widać, dokąd się weszło */
  leaves(u) { return !!this.w.app && /^https?:/i.test(u) && !OKNA.inside(this.w.app.home, u); }
  warn(u, x) { if (this.dead) return; if (this.wc) this.wc.stop(); this.error = { kind: 'danger', why: x.why, name: x.name || '', code: A.host(u), url: u }; this.page = ''; this.url = u; this.title = A.host(u); this.going = ''; this.signals = null; this.w.place(); this.w.changed(); }
  judge(url, main, sig) { // sygnały ze strony i jej ramek (np. pole karty w ramce)
    if (!cfg.guard || this.error || this.page || !sig || typeof sig !== 'object') return; const g = this.signals = this.signals || {}; for (const k of ['password', 'card', 'blik', 'pesel', 'phone', 'email']) if (sig[k]) g[k] = true; if (main) { g.text = String(sig.text || ''); g.title = String(sig.title || ''); }
    const u = this.wc.getURL(); if (g.text === undefined || passed.has(A.host(u))) return; const x = G.page(u, g); if (x) { this.wc.setAudioMuted(true); this.warn(u, x); }
  }
  /* formularze logowania w karcie i jej ramkach; adres zawsze bierzemy z silnika, nie od strony */
  frames(key) { const out = []; for (const [k, x] of this.forms) { let s = ''; try { s = x.f.isDestroyed && x.f.isDestroyed() ? '' : x.f.origin === 'null' ? '' : P.site(x.f.url); } catch { /* ramka zniknęła */ } if (!s) this.forms.delete(k); else if (!key || s === key) out.push({ ...x, site: s }); } return out; }
  form(f, kind) { const k = f.processId + ':' + f.routingId, had = this.forms.size; if (kind) this.forms.set(k, { f, kind }); else this.forms.delete(k); if (had !== this.forms.size) this.w.changed(); if (!kind) this.offerSoon(); }
  sent(url, d) { // wysłany formularz: pytamy o zapis dopiero, gdy logowanie wygląda na udane
    const key = P.site(url), s = (x) => (typeof x === 'string' ? x : ''); if (!key || !cfg.passwords || this.w.priv || cfg.pwNever.includes(key) || danger(url)) return; let user = s(d && d.user).slice(0, 500); const pass = s(d && d.pass).slice(0, 2000);
    if (user && !pass) { this.lastUser = { key, user, at: Date.now() }; return; } if (!pass) return; if (!user && this.lastUser && this.lastUser.key === key && Date.now() - this.lastUser.at < 6e5) user = this.lastUser.user;
    const p = (this.pend = { key, url, user, pass, kind: s(d.kind), at: Date.now() }); for (const n of [3000, 9000]) setTimeout(() => { if (this.pend === p && !this.frames(key).some((x) => x.kind !== 'user')) this.offer(); }, n); setTimeout(() => { if (this.pend === p) this.pend = null; }, 25000);
  }
  offerSoon() { if (!this.pend) return; clearTimeout(this.pendT); this.pendT = setTimeout(() => { const p = this.pend; if (!p || this.dead) return; if (p.kind === 'login' && this.frames(p.key).some((x) => x.kind === 'login')) return; this.offer(); }, 1500); }
  async offer() {
    const p = this.pend; this.pend = null; if (!p || this.dead || (this.error && this.error.kind === 'danger')) return; const id = p.key + '\n' + p.user; let old = null, extra = '';
    if (!pw.locked()) { const m = pw.match(p.url), same = m.exact.concat(m.near).find((e) => e.pass === p.pass); if (same) { if (!same.user && p.user) pw.edit(same.id, { user: p.user }); return; } old = m.exact.find((e) => e.user === p.user) || (!p.user && m.exact.length === 1 ? m.exact[0] : null); const x = pw.all().find((e) => e.pass === p.pass); if (x) extra = '\n\n' + T('Tego samego hasła używasz też na {n}. Lepiej ustaw inne.', { n: x.site || x.title }); }
    if (pwSkip.has(id) && !old) return; if (pw.locked()) pwSkip.add(id);
    const r = await this.w.ask({ text: T(old ? 'Zaktualizować hasło dla {n}?' : 'Zapisać hasło do {n}?', { n: p.key + (p.user ? ' (' + p.user + ')' : '') }) + extra, yes: T('Zapisz'), no: T('Nie teraz'), never: old ? '' : T('Nigdy dla tej strony'), safe: true });
    if (r === 'never') { cfg.pwNever = [...new Set([...cfg.pwNever, p.key])]; store.save('settings'); return; } if (r !== true) { pwSkip.add(id); return; } if (!(await pwOpen(this.w))) return;
    const m = pw.match(p.url), e = m.exact.find((x) => x.user === p.user) || (old && pw.get(old.id)); if (e) { if (e.pass !== p.pass) pw.edit(e.id, { pass: p.pass }); } else pw.put(p); say(T('Gotowe'), this.w); for (const w of wins) w.send('passwords');
  }
  async external(u) { if (this.asking || !/^[a-z][a-z0-9+.-]+:/i.test(u) || /^(javascript|file|data|chrome|chrome-[a-z]+|devtools|ms-msdt|search-ms|ms-officecmd):/i.test(u)) return; this.asking = true; const yes = await this.w.ask({ text: T('Strona chce otworzyć inny program: {n}', { n: u.split(':')[0] }), yes: T('Otwórz'), no: T('Anuluj') }); this.asking = false; if (yes) shell.openExternal(u).catch(() => {}); }
  /* Usypianie: karta nieużywana od dłuższego czasu oddaje pamięć. Zostają adres, historia Wstecz/Dalej, przewinięcie i dane sesji strony. */
  tired() {
    const wc = this.wc; if (!wc || this.dead || this.nap || this.w.active === this || this.w.htmlFull === this || this.page || this.error || this.loading || wc.isLoading() || this.audible || wc.isCurrentlyAudible() || this.live || this.typed.size || this.pend || wc.isDevToolsOpened() || wc.isBeingCaptured() || !/^https?:/.test(this.url)) return false;
    if ((this.from && !this.from.dead) || this.w.tabs.some((t) => t.from === this)) return false; // np. okno logowania związane ze stroną, która je otworzyła
    let o = ''; try { o = new URL(this.url).origin; } catch { return false; } if (cfg.perms[o] && cfg.perms[o].powiadomienia) return false; // komunikator lub poczta z włączonymi powiadomieniami
    return ![...liveDownloads.values()].some((x) => x.wc === wc);
  }
  async sleep() {
    if (this.napping || !this.tired()) return false; const wc = this.wc; this.napping = true;
    const s = await Promise.race([wc.mainFrame.executeJavaScript('(()=>{try{return JSON.stringify({...sessionStorage})}catch{return "{}"}})()'), new Promise((x) => setTimeout(() => x(null), 2000))]).catch(() => null);
    if (typeof s !== 'string' || s.length > 4e6 || this.wc !== wc || !this.tired()) { this.napping = false; return false; }
    const h = wc.navigationHistory, entries = h.getAllEntries(); this.nap = { entries, index: h.getActiveIndex(), origin: new URL(this.url).origin, store: s }; if (!entries.length) { this.nap = null; this.napping = false; return false; }
    this.fade = { id: wc.id, nap: this.nap }; wc.close({ waitForBeforeUnload: true }); // strona może odmówić (niezapisana praca) – wtedy nic się nie zmienia
    for (let i = 0; i < 50 && this.napping && this.nap; i++) await sleepMs(100); if (this.view) { this.nap = null; this.napping = false; return false; } return !!this.nap;
  }
  asleep() { const v = this.view; this.view = null; this.fade = null; this.shown = false; this.wcId = 0; this.napping = false; this.audible = this.loading = false; this.forms.clear(); try { this.w.win.contentView.removeChildView(v); } catch { /* okno zamykane */ } this.w.top = ''; if (this.w.active === this) this.wake(); this.w.place(); this.w.changed(); }
  go(input) {
    const p = A.parse(input, cfg.engine); if (!p) return;
    this.nap = null; this.lazy = ''; this.error = null; this.upgraded = p.upgraded ? p.url : ''; this.page = '';
    const x = danger(p.url); if (x) return this.warn(p.url, x);
    this.going = p.url; if (!this.url) this.url = p.url; this.load(p.url); this.w.place(); this.w.changed();
    if (this.w.active === this) this.wc.focus();
  }
  wake() {
    if (this.nap && !this.view) { const n = this.nap, u = this.url, x = danger(u); this.nap = null; if (x) return this.warn(u, x); this.store = { origin: n.origin, data: n.store }; this.make(null, u); this.going = u; if (this.zoom) this.wc.setZoomLevel(this.zoom); this.wc.navigationHistory.restore({ entries: n.entries, index: n.index }).catch(() => {}); return; }
    if (this.lazy) { const u = this.lazy; this.lazy = ''; const x = danger(u); if (x) this.warn(u, x); else this.load(u); } }
  show(page) { if (this.w.app) return void this.go(this.w.app.home); this.page = page; if (this.wc) { this.wc.stop(); this.wc.setAudioMuted(true); } this.w.place(); this.w.changed(); }
  setZoom(step) { if (!this.wc) return; this.zoom = step === 0 ? 0 : Math.max(-5, Math.min(7, this.wc.getZoomLevel() + step * 0.5)); this.wc.setZoomLevel(this.zoom); this.w.changed(); }
  async favicon(list) {
    const u = (list || []).find((x) => /^(https?|data):/.test(x)), h = iconKey(this.url); if (!u) return;
    if (icons[h] && this.icon) return;
    try {
      let s = u; if (!/^data:/.test(u)) { const r = await (this.ses || this.w.ses).fetch(u, { signal: AbortSignal.timeout(8000) }), type = (r.headers.get('content-type') || 'image/x-icon').split(';')[0]; if (!r.ok || !/^image\//.test(type)) return; const b = Buffer.from(await r.arrayBuffer()); if (b.length > 60000) { const i = nativeImage.createFromBuffer(b); if (i.isEmpty()) return; s = i.resize({ width: 48, height: 48, quality: 'best' }).toDataURL(); } else s = `data:${type};base64,${b.toString('base64')}`; }
      if (!/^data:image\//.test(s) || s.length > 90000 || h !== iconKey(this.url)) return; this.icon = s; this.w.changed();
      if (!this.w.priv) { icons[h] = s; const k = Object.keys(icons); if (k.length > 1500) delete icons[k[0]]; store.save('icons'); }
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
    if (this.w.app) { sep(); add(T('Otwórz w przeglądarce'), () => this.w.host([this.url])); add(T('Utwórz skrót na pulpicie'), () => shortcut(this.w, this.w.app)); }
    sep(); add(T('Narzędzia dla programistów'), () => wc.inspectElement(p.x, p.y));
    Menu.buildFromTemplate(m).popup({ window: this.w.win });
  }
  async pdf() { if (!this.wc || this.page || this.error) return; try { const f = freeName(saveDir(), (this.title || A.host(this.url) || 'strona').slice(0, 100) + '.pdf'); fs.writeFileSync(f, await this.wc.printToPDF({ printBackground: true })); say(T('Zapisano: {n}', { n: path.basename(f) }), this.w); } catch (e) { say(T('Przerwane') + ': PDF', this.w); } }
  state() {
    const n = this.wc && this.wc.navigationHistory;
    return { id: this.id, asleep: !!(this.nap && !this.view) || !!this.lazy, url: this.page ? '' : this.going || this.url, title: this.title, icon: this.page ? '' : this.icon, page: this.page, error: this.error, loading: !!this.loading && !this.page, audible: !!this.audible, muted: !!this.muted, blocked: this.blocked, back: !!n && (this.page ? !!this.url : n.canGoBack()), forward: !!n && !this.page && n.canGoForward(), zoom: Math.round(Math.pow(1.2, this.zoom) * 100), off: siteOff(A.host(this.url)), marked: bookmarks.some((b) => b.url === this.url), login: !this.page && !this.error && this.frames().length > 0 };
  }
  destroy() { this.dead = true; if (this.view) { try { this.w.win.contentView.removeChildView(this.view); } catch { /* okno zamykane */ } if (this.wc) this.wc.close({ waitForBeforeUnload: false }); this.view = null; } }
}
const CONSENT = fs.readFileSync(path.join(__dirname, 'lib', 'consent.js'), 'utf8');

/* ───── usypianie kart ───── */
const sleepMs = (n) => new Promise((x) => setTimeout(x, n));
function memory() { const total = os.totalmem(); let free = os.freemem(); if (process.platform === 'linux') try { free = +/MemAvailable:\s+(\d+)/.exec(fs.readFileSync('/proc/meminfo', 'utf8'))[1] * 1024; } catch { /* zostaje freemem */ } return { total, free }; }
const napAfter = ({ total, free } = memory()) => (cfg.sleep === 'off' ? Infinity : cfg.sleep !== 'auto' ? +cfg.sleep : free / total < 0.12 ? 3 : total < 4.6e9 ? 10 : 30) * 60e3; // minuty bez zaglądania na kartę
let napRun = false;
async function napTabs(now = Date.now(), limit = napAfter()) { if (napRun) return; napRun = true; try { for (const w of wins) for (const t of [...w.tabs].sort((a, b) => (a.awake || 0) - (b.awake || 0))) { if (!t.awake) t.awake = now; if (now - t.awake >= limit) await t.sleep(); } } catch (e) { console.warn('Usypianie:', e.message); } napRun = false; }

/* wbudowany podgląd PDF otwiera się w ramce pod tym adresem */
const PDF_VIEW = 'chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/';

/* ───── okno ───── */
/* Windows 10 i 11: karty leżą w samej belce okna, obok przycisków systemu. Starsze systemy i Linux mają zwykłą belkę. */
const BAR = (WIN >= 10 && !OLD) || (TEST && process.env.PAKER_BELKA) ? 38 : 0;
class Win {
  constructor({ priv = false, bounds, program = null } = {}) {
    const bar = program ? 0 : BAR; this.app = program; this.priv = priv; this.tabs = []; this.closed = []; this.rect = { x: 0, y: 110, width: 1280, height: 600 }; this.over = false; this.userFull = false;
    this.ses = prepare(priv ? session.fromPartition('private-' + nextId++) : webSession(), priv);
    this.win = new BaseWindow({ width: 1280, height: 820, minWidth: 480, minHeight: 420, ...bounds, title: program ? program.name : I18N.APP[lang], backgroundColor: priv ? '#241b33' : '#eef1f6', icon: path.join(__dirname, 'build', 'icon.png'), autoHideMenuBar: true, ...(bar ? { titleBarStyle: 'hidden', titleBarOverlay: { color: priv ? '#ece6f7' : '#eef1f6', symbolColor: '#18233a', height: BAR } } : {}) }); if (program) this.rect.y = 0;
    this.ui = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload-ui.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
    this.ui.setBackgroundColor('#00000000'); this.win.contentView.addChildView(this.ui);
    const c = this.ui.webContents; c.setUserAgent(FULL_UA);
    c.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) this.add({ url }); return { action: 'deny' }; });
    c.on('will-navigate', (e) => { if (e.url.split(/[?#]/)[0] !== UI) e.preventDefault(); }); c.on('before-input-event', (e, i) => keys(this, e, i));
    c.on('context-menu', (e, p) => { if (p.isEditable) Menu.buildFromTemplate([{ label: T('Wytnij'), role: 'cut' }, { label: T('Kopiuj'), role: 'copy' }, { label: T('Wklej'), role: 'paste' }, { label: T('Zaznacz wszystko'), role: 'selectAll' }]).popup({ window: this.win }); });
    c.loadURL(UI + '?' + (priv ? 'private=1&' : '') + (program ? 'okno=1' : bar ? 'belka=1' : ''));
    this.win.on('focus', clipFocus); this.win.on('blur', () => clipBlur(this)); this.win.on('resize', () => this.place()); this.win.on('enter-full-screen', () => this.place());
    this.win.on('leave-full-screen', () => { this.userFull = false; if (this.htmlFull && this.htmlFull.wc) this.htmlFull.wc.executeJavaScript('document.exitFullscreen&&document.exitFullscreen()').catch(() => {}); this.htmlFull = null; this.place(); this.changed(); });
    this.win.on('close', (e) => {
      if (plain(this) && [...wins].filter(plain).length === 1) saveSession(this); if (this.side && !quitting) { e.preventDefault(); this.leaving = true; this.side.shut(); return; } if (!this.app) return; // program w panelu może mieć niezapisaną pracę
      const b = this.win.getNormalBounds(); programs[this.app.id] = { ...programs[this.app.id], w: b.width, h: b.height }; store.save('programs');
      const t = this.active; if (!quitting && t && t.wc && !t.error && !t.hung && !t.wc.isCrashed()) { e.preventDefault(); t.wc.close({ waitForBeforeUnload: true }); } // program może mieć niezapisaną pracę: najpierw pyta strona, potem znika okno
    });
    this.win.on('closed', () => { wins.delete(this); for (const t of cards(this)) t.destroy(); this.side = null; for (const [id, a] of asks) if (a.w === this) { asks.delete(id); a.done(null); } if (!this.ui.webContents.isDestroyed()) this.ui.webContents.close({ waitForBeforeUnload: false }); if (priv) { this.ses.clearStorageData().catch(() => {}); for (let i = downloads.length; i--;) if (downloads[i].priv && ![...wins].some((w) => w.priv)) downloads.splice(i, 1); } if (!wins.size) app.quit(); });
    wins.add(this); this.place();
  }
  get active() { return this.tabs.find((t) => t.id === this.activeId); }
  host(urls) { if (this.app) return browse(urls); for (const u of urls) this.add({ url: u }); return this; } // okno, w którym otwierają się zwykłe strony
  panel(p, tab) { // program w panelu bocznym; inny program zastępuje poprzedni
    if (this.app || this.win.isDestroyed() || !(p = OKNA.clean(p))) return false; if (this.side) { if (this.side.app.id === p.id && this.side.app.url === p.url) { this.side.next = null; if (this.side.tab.wc) this.side.tab.wc.focus(); } else { this.side.next = p; this.side.shut(); } return true; }
    if (!this.priv) store.set('panel', p); this.side = new Side(this, p); this.side.open(tab); this.changed(); return true;
  }
  send(name, data) { if (this.ui.webContents.isDestroyed()) return; if (name === 'focus-address' || name === 'find') this.ui.webContents.focus(); this.ui.webContents.send('ui', name, data); }
  add({ url, page, back, after, lazy, title } = {}) {
    if (this.app && this.tabs.length) { const w = browse([]); return w.add({ url, page }); } // okno programu ma jedną stronę, nowe karty idą do przeglądarki
    const t = new Tab(this, { page, lazy, title }), i = after ? this.tabs.indexOf(after) + 1 : 0; if (i) this.tabs.splice(i, 0, t); else this.tabs.push(t);
    if (!back && !lazy) this.select(t.id); if (url) t.go(url); else if (!back && !lazy) this.send('focus-address'); this.changed(); return t;
  }
  select(id) { const t = this.tabs.find((x) => x.id === id); if (!t) return; const was = this.active; if (was) was.awake = Date.now(); this.activeId = id; t.awake = Date.now(); t.wake(); this.place(); this.changed(); this.send('selected'); if (t.wc && !t.page && !t.error) t.wc.focus(); else this.ui.webContents.focus(); }
  close(id) {
    const i = this.tabs.findIndex((t) => t.id === id); if (i < 0) return; const [t] = this.tabs.splice(i, 1);
    if (this.htmlFull === t) { this.htmlFull = null; this.win.setFullScreen(this.userFull); }
    if (/^https?:/.test(t.url)) { this.closed.push({ url: t.url, title: t.title, i }); if (this.closed.length > 25) this.closed.shift(); }
    t.destroy(); if (!this.tabs.length) { if (!this.win.isDestroyed()) this.win.close(); return; }
    if (this.activeId === id) this.select(this.tabs[Math.min(i, this.tabs.length - 1)].id); this.changed();
  }
  place() { // widok karty leży nad interfejsem; gdy otwarte jest menu lub okienko, interfejs (przezroczysty) wychodzi na wierzch
    if (this.win.isDestroyed()) return; const c = this.win.getContentBounds(), a = this.active, full = this.htmlFull && this.htmlFull === a, s = this.side && this.side.tab, sfull = !!s && this.htmlFull === s, all = { x: 0, y: 0, width: c.width, height: c.height };
    this.ui.setBounds({ x: 0, y: 0, width: c.width, height: c.height });
    for (const t of this.tabs) if (t.view) {
      const on = t === a && !t.page && !t.error && !sfull; if (t.wc) t.wc.setAudioMuted(!!t.muted || !!t.page);
      if (!on) { if (t.shown) { t.view.setVisible(false); t.shown = false; } continue; }
      const r = full ? all : this.rect; t.view.setBounds({ x: r.x, y: r.y, width: Math.max(1, Math.min(r.width, c.width)), height: Math.max(1, Math.min(r.height, c.height - r.y)) });
      if (!t.shown) { this.win.contentView.addChildView(t.view); t.view.setVisible(true); t.shown = true; this.top = ''; }
    }
    if (s && s.view) {
      const r = sfull ? all : this.sideRect, on = !!r && !s.error && !full;
      if (on) { s.view.setBounds({ x: r.x, y: r.y, width: Math.max(1, Math.min(r.width, c.width - r.x)), height: Math.max(1, Math.min(r.height, c.height - r.y)) }); if (!s.shown) { this.win.contentView.addChildView(s.view); s.view.setVisible(true); s.shown = true; this.top = ''; } } else if (s.shown) { s.view.setVisible(false); s.shown = false; }
    }
    const want = this.over && !full && !sfull ? 'ui' : 'page'; if (this.top !== want) { this.top = want; this.win.contentView.addChildView(want === 'ui' || !a || !a.shown ? this.ui : a.view); if (want === 'page' && s && s.shown) this.win.contentView.addChildView(s.view); }
  }
  changed() { if (this.timer) return; this.timer = setTimeout(() => { this.timer = 0; if (this.win.isDestroyed()) return; const a = this.active; this.win.setTitle(this.app ? this.app.name : (a && !a.page && a.title ? a.title + ' – ' : '') + I18N.APP[lang]); this.send('state', { side: this.side && this.side.state(), tabs: this.tabs.map((t) => t.state()), active: this.activeId, full: this.userFull, blocked: cfg.blocked, adblock: cfg.adblock, canReopen: this.closed.length > 0 }); }, 30); }
  ask(o) { return new Promise((done) => { if (this.win.isDestroyed()) return done(null); const id = nextId++; asks.set(id, { w: this, done, o: { id, ...o } }); if (this.ready) this.send('ask', { id, ...o }); }); }
}
/* Panel boczny: program Paker obok strony. Dla karty z programem udaje okno, więc strona w panelu ma te same zabezpieczenia co zwykła karta, a odnośniki do innych stron idą do kart. */
class Side {
  constructor(w, p) { this.main = w; this.app = { ...p, home: pakerHome() + p.url.slice(PROG.HOME.length) }; this.ses = w.ses; this.next = null; this.tab = new Tab(this); this.tab.page = ''; this.tabs = [this.tab]; this.activeId = this.tab.id; }
  get win() { return this.main.win; } get priv() { return this.main.priv; } get active() { return this.tab; } get userFull() { return this.main.userFull; }
  get htmlFull() { return this.main.htmlFull; } set htmlFull(t) { this.main.htmlFull = t; } set top(v) { this.main.top = v; }
  open(x) { const t = this.tab; if (x && /^https?:/.test(x.url) && OKNA.inside(this.app.home, x.url) && x.nap && Array.isArray(x.nap.entries)) { t.url = x.url; t.nap = x.nap; t.zoom = +x.zoom || 0; t.wake(); } else t.go(this.app.home); }
  place() { this.main.place(); } changed() { this.main.changed(); } send(...a) { this.main.send(...a); } ask(o) { return this.main.ask(o); } select() {}
  add({ url, page, back } = {}) { return this.main.add({ url, page, back, after: this.main.active }); } host(urls) { return this.main.host(urls); }
  shut() { const t = this.tab; if (t.wc && !t.error && !t.hung && !t.wc.isCrashed()) t.wc.close({ waitForBeforeUnload: true }); else this.close(); } // najpierw pyta program, bo może mieć niezapisaną pracę
  stay() { this.next = null; this.main.leaving = false; if (!this.main.tabs.length) this.main.add({ page: 'home' }); }
  close() {
    const w = this.main; if (w.side !== this) return; w.side = null; if (w.htmlFull === this.tab) { w.htmlFull = null; w.win.setFullScreen(w.userFull); } this.tab.destroy(); w.top = ''; w.place(); w.changed();
    if (w.leaving) setImmediate(() => { if (!w.win.isDestroyed()) w.win.close(); }); else if (this.next) w.panel(this.next); else if (w.active && w.active.wc && !w.active.page && !w.active.error) w.active.wc.focus();
  }
  state() { const t = this.tab, { id, url, name, icon } = this.app; return { id, url, name, icon, at: t.url, loading: !!t.loading, error: t.error ? t.error.code || t.error.kind : '' }; }
  key(e, i) { // skróty dotyczące programu działają w panelu, skróty okna i kart jak zwykle, resztę (np. Ctrl+F) dostaje program
    if (i.type !== 'keyDown') return; const c = (i.control || i.meta) && !i.alt, k = i.key.toLowerCase(), t = this.tab; let f = null;
    if (c && k === 'w') f = () => this.shut(); else if ((c && k === 'r') || k === 'f5') f = () => reload(t, i.shift); else if (c && k === 'p' && !i.shift) f = () => t.wc && t.wc.print(); else if (c && (k === '=' || k === '+')) f = () => t.setZoom(1); else if (c && k === '-') f = () => t.setZoom(-1); else if (c && k === '0') f = () => t.setZoom(0); else if (k === 'f12' || (c && i.shift && k === 'i')) f = () => t.wc && t.wc.toggleDevTools();
    if (f) { e.preventDefault(); if (!i.isAutoRepeat || k === '=' || k === '+' || k === '-') f(); } else if ((c && (/^[tnl1-9]$/.test(k) || k === 'tab')) || k === 'f11' || k === 'f6') keys(this.main, e, i);
  }
}
function saveSession(w) { if (VAULT && !vault.unlocked()) return; store.set('session', cfg.restore ? w.tabs.filter((t) => /^https?:/.test(t.url)).map((t) => ({ url: t.url, title: t.title, on: t.id === w.activeId })) : []); }
function restoreTabs(w) { const s = cfg.restore ? store.get('session', []) : []; let on = null; for (const x of s.slice(0, 100)) if (x && /^https?:/.test(x.url)) { const t = w.add({ lazy: x.url, title: String(x.title || '') }); if (x.on) on = t; } return on || w.tabs.find((t) => t.lazy); }
/* Aktualizacja otwartego programu (wznowienie.js): wszystkie karty z historią, przewinięciem i wpisanymi danymi, także gdy na co dzień karty nie są przywracane.
   false = teraz się nie zamykamy: trwa pobieranie, rozmowa z kamerą lub mikrofonem albo otwarte jest okno prywatne, którego z zasady nie zapisujemy. */
async function keepWork() {
  const open = [...wins].filter((w) => !w.win.isDestroyed());
  if (liveDownloads.size || open.some((w) => (w.priv && w.tabs.some((t) => /^https?:/.test(t.url))) || cards(w).some((t) => t.live))) return false;
  const normal = open.filter(plain), apps = open.filter((w) => w.app && w.active);
  if (VAULT) { if (vault.unlocked()) { if (normal.length) saveSession(normal[normal.length - 1]); await saveVault(); } }
  else {
    const one = async (t) => {
      let nap = t.nap; const wc = t.wc;
      if (!nap && wc && !t.page) {
        const s = await Promise.race([wc.mainFrame.executeJavaScript('(()=>{try{return JSON.stringify({...sessionStorage})}catch{return "{}"}})()'), sleepMs(2000)]).catch(() => null), h = wc.navigationHistory;
        nap = { entries: h.getAllEntries().filter((x) => /^https?:/.test(x.url)), index: 0, origin: new URL(t.url).origin, store: typeof s === 'string' && s.length < 4e6 ? s : '{}' };
        const now = h.getEntryAtIndex(h.getActiveIndex()); nap.index = Math.max(0, nap.entries.findIndex((x) => x.url === (now && now.url) && x.pageState === now.pageState));
      }
      return { url: t.url, title: t.title, on: t.id === t.w.activeId, zoom: t.zoom, nap: nap && nap.entries.length ? nap : null };
    };
    const windows = []; for (const w of normal) windows.push(await Promise.all(w.tabs.filter((t) => /^https?:/.test(t.url)).map(one)));
    const panels = []; for (const w of normal) panels.push(w.side && !w.side.tab.error ? { ...w.side.app, tab: await one(w.side.tab) } : null);
    const programs = []; for (const w of apps) programs.push({ ...w.app, tab: await one(w.active) });
    store.set('wznow', { at: Date.now(), windows, panels, programs });
    if (normal.length) saveSession(normal[normal.length - 1]);
    for (const s of [webSession(), fbSession()]) { s.flushStorageData(); await s.cookies.flushStore().catch(() => {}); } await sleepMs(800);
  }
  quitting = true; store.save('settings'); store.flushAll(); return true;
}
function reopenWork(urls) {
  const back = store.get('wznow', {}); if (!Array.isArray(back.windows)) return false;
  const fresh = Date.now() - back.at < 86400e3, list = fresh ? back.windows.filter((x) => Array.isArray(x) && x.length) : [], apps = fresh && Array.isArray(back.programs) ? back.programs.filter((x) => OKNA.clean(x)) : []; store.set('wznow', {}); store.flushAll(); if (!list.length && !apps.length) return false;
  const panels = Array.isArray(back.panels) ? back.panels : [];
  for (const tabs of list) {
    const w = new Win({ priv: false }); let on = null;
    for (const x of tabs.slice(0, 300)) if (x && /^https?:/.test(x.url)) { const t = w.add({ lazy: x.url, title: String(x.title || '') }); if (x.nap && Array.isArray(x.nap.entries)) { t.nap = x.nap; t.lazy = ''; t.zoom = +x.zoom || 0; } if (x.on) on = t; }
    if (w.tabs.length) w.select((on || w.tabs[0]).id); else w.add({ page: 'home' }); const p = panels[back.windows.indexOf(tabs)]; if (p) w.panel(p, p.tab);
  }
  if (urls.length) browse(urls);
  for (const x of apps) openProgram(x, x.tab); return true;
}
function openWindow({ priv = false, urls = [], restore = false } = {}) {
  if (priv && cfg.family) { priv = false; say(T('Wyłączone w trybie rodzinnym')); if (!urls.length && wins.size) return [...wins][0]; }
  const w = new Win({ priv });
  if (restore && !priv) { const on = restoreTabs(w); if (on && !urls.length) w.select(on.id); }
  for (const u of urls) w.add({ url: u }); if (!w.tabs.length) w.add({ page: 'home' });
  return w;
}

/* zwykłe okno przeglądarki na wierzchu; gdy działały tylko okna programów, wraca z kartami z ostatniego razu */
function browse(urls) {
  let w = [...wins].reverse().find(plain); if (!w && VAULT && !vault.unlocked()) { w = openWindow(); unlock(w, urls); return w; }
  if (!w) return openWindow({ urls, restore: true }); if (w.win.isMinimized()) w.win.restore(); w.win.focus(); for (const u of urls) w.add({ url: u }); return w;
}

/* ───── programy Paker w osobnych oknach ───── */
const programs = store.get('programs', {}); // opis programów otwieranych ze skrótu i rozmiar ich okien
const programDir = path.join(app.getPath('userData'), 'programy'), programExe = () => process.env.APPIMAGE || process.execPath;
const programOf = (id) => OKNA.builtin(id, lang) || OKNA.clean(programs[id]);
function openProgram(x, tab) {
  const p = OKNA.clean(x); if (!p) return null; const size = programs[p.id] || {}; programs[p.id] = { ...size, ...p }; store.save('programs');
  const old = [...wins].find((w) => w.app && w.app.id === p.id); if (old) { if (old.win.isMinimized()) old.win.restore(); old.win.focus(); return old; }
  const home = pakerHome() + p.url.slice(PROG.HOME.length), n = (v, min, d) => (Number.isFinite(v) && v >= min && v < 10000 ? v : d), w = new Win({ program: { ...p, home }, bounds: { width: n(size.w, 480, 1100), height: n(size.h, 420, 780) } });
  if (tab && /^https?:/.test(tab.url) && OKNA.inside(home, tab.url) && tab.nap && Array.isArray(tab.nap.entries)) { const t = w.add({ lazy: tab.url }); t.nap = tab.nap; t.lazy = ''; t.zoom = +tab.zoom || 0; w.select(t.id); } else w.add({ url: home });
  dress(w).catch((e) => console.warn('Ikona programu:', e.message)); return w;
}
async function programIcon(p) { // { png, ico } w folderze danych albo null, gdy nie ma sieci
  const png = path.join(programDir, p.id + '.png'), ico = path.join(programDir, p.id + '.ico'); if (fs.existsSync(png) && fs.existsSync(ico)) return { png, ico }; if (!p.icon) return null;
  const r = await session.fromPartition('filter-lists').fetch(pakerHome() + p.icon.slice(PROG.HOME.length), { signal: AbortSignal.timeout(15000), credentials: 'omit' }); if (!r.ok) return null;
  const i = nativeImage.createFromBuffer(Buffer.from(await r.arrayBuffer())); if (i.isEmpty()) return null; const at = (n) => i.resize({ width: n, height: n, quality: 'best' }).toPNG();
  fs.mkdirSync(programDir, { recursive: true }); fs.writeFileSync(ico, OKNA.ico([16, 24, 32, 48, 256].map((n) => [n, at(n)]))); fs.writeFileSync(png, at(256)); return { png, ico };
}
const programId = (p) => 'io.github.jkusa87art.webbrowser.' + p.id;
async function dress(w) { // własna ikona i osobne miejsce na pasku zadań, także po przypięciu
  const p = w.app, i = await programIcon(p).catch(() => null); if (w.win.isDestroyed()) return; if (i) w.win.setIcon(nativeImage.createFromPath(i.png));
  if (process.platform === 'win32' && w.win.setAppDetails) w.win.setAppDetails({ appId: programId(p), appIconPath: i ? i.ico : process.execPath, appIconIndex: 0, relaunchCommand: `"${process.execPath}" ${OKNA.ARG}${p.id}`, relaunchDisplayName: p.name });
}
async function shortcut(w, x) {
  const p = OKNA.clean(x); if (!p) return ''; programs[p.id] = { ...programs[p.id], ...p }; store.save('programs'); let f = '';
  try {
    const i = await programIcon(p).catch(() => null), dir = app.getPath('desktop'); fs.mkdirSync(dir, { recursive: true });
    if (process.platform === 'win32') {
      f = OKNA.place(dir, p.name, '.lnk', (l) => { try { return shell.readShortcutLink(l).args === OKNA.ARG + p.id; } catch { return false; } });
      if (!shell.writeShortcutLink(f, 'create', { target: process.execPath, args: OKNA.ARG + p.id, cwd: path.dirname(process.execPath), description: p.name, icon: i ? i.ico : process.execPath, iconIndex: 0, appUserModelId: programId(p) })) throw new Error('skrót');
    } else {
      const text = OKNA.entry(p, programExe(), i && i.png), mine = (l) => { try { return fs.readFileSync(l, 'utf8').includes(OKNA.ARG + p.id + '\n'); } catch { return false; } }; f = OKNA.place(dir, p.name, '.desktop', mine); fs.writeFileSync(f, text, { mode: 0o755 }); fs.chmodSync(f, 0o755);
      if (!TEST) { execFile('gio', ['set', f, 'metadata::trusted', 'true'], () => {}); const menu = path.join(app.getPath('home'), '.local/share/applications'); fs.mkdirSync(menu, { recursive: true }); fs.writeFileSync(path.join(menu, 'paker-program-' + p.id + '.desktop'), text); } // część pulpitów Linuksa nie pokazuje ikon, więc program jest też w menu
    }
    say(T('Skrót „{n}” jest na pulpicie', { n: p.name }), w); return f;
  } catch (e) { console.warn('Skrót:', e.message); say(T('Nie udało się utworzyć skrótu.'), w); return ''; }
}

/* ───── skróty klawiszowe ───── */
function keys(w, e, i) {
  if (w.key) return w.key(e, i); // program w panelu bocznym
  if (i.type !== 'keyDown' || w.win.isDestroyed()) return; const c = i.control || i.meta, s = i.shift, a = w.active, k = i.key.toLowerCase(), wc = a && !a.page && a.wc;
  let f = null;
  if (c && !i.alt) {
    if (k === 't') f = () => (s ? reopen(w) : w.add()); else if (k === 'w') f = () => (w.app ? w.win.close() : a && w.close(a.id)); else if (k === 'n') f = () => openWindow({ priv: s });
    else if (k === 'l') f = () => w.send('focus-address'); else if (k === 'r') f = () => reload(a, s); else if (k === 'f' && !s) f = () => w.send('find'); else if (k === 'd' && !s) f = () => mark(w);
    else if (k === 'h' && !s) f = () => toPage(w, 'history'); else if (k === 'j' && !s) f = () => toPage(w, 'downloads'); else if (k === 'b') f = s ? () => { cfg.marksBar = !cfg.marksBar; store.save('settings'); for (const x of wins) x.send('cfg', publicCfg()); } : () => toPage(w, 'bookmarks'); else if (k === 'p' && !s) f = () => wc && wc.print(); else if (k === 'i' && s) f = () => wc && wc.toggleDevTools();
    else if (k === 'tab') f = () => { const n = w.tabs.length, x = w.tabs.indexOf(a); w.select(w.tabs[(x + (s ? n - 1 : 1)) % n].id); };
    else if (/^[1-9]$/.test(k)) f = () => { const t = k === '9' ? w.tabs[w.tabs.length - 1] : w.tabs[k - 1]; if (t) w.select(t.id); };
    else if (k === '=' || k === '+') f = () => a && a.setZoom(1); else if (k === '-') f = () => a && a.setZoom(-1); else if (k === '0') f = () => a && a.setZoom(0);
  } else if (i.alt && !c) { if (k === 'arrowleft') f = () => nav(a, -1); else if (k === 'arrowright') f = () => nav(a, 1); else if (k === 'home') f = () => a && a.show('home'); else if (k === 'd') f = () => w.send('focus-address'); }
  else if (k === 'f5') f = () => reload(a, s); else if (k === 'f11') f = () => toggleFull(w); else if (k === 'f12') f = () => wc && wc.toggleDevTools(); else if (k === 'f6') f = () => w.send('focus-address');
  if (f) { e.preventDefault(); if (!i.isAutoRepeat || k === 'tab' || k === '=' || k === '-') f(); }
}
const toggleFull = (w) => { w.userFull = !w.userFull; w.win.setFullScreen(w.userFull); w.changed(); };
const reopen = (w) => { const x = w.closed.pop(); if (x) { const t = w.add({ url: x.url }); w.tabs.splice(w.tabs.indexOf(t), 1); w.tabs.splice(x.i, 0, t); w.changed(); } };
function nav(t, d) { if (!t) return; if (t.page && d < 0 && t.url && t.wc) { t.page = ''; t.w.place(); t.w.changed(); return; } const n = t.wc && t.wc.navigationHistory; if (!n) return; if (t.error && d < 0 && t.error.kind === 'danger') { t.error = null; t.url = t.wc.getURL(); if (!t.url) t.page = 'home'; t.w.place(); t.w.changed(); return; } if (d < 0 ? n.canGoBack() : n.canGoForward()) { const i = n.getActiveIndex() + d, x = n.getEntryAtIndex(i); if (x && t.stray(x.url)) return t.move('', i); t.error = null; d < 0 ? n.goBack() : n.goForward(); } }
function reload(t, hard) { if (!t || t.page) return; if (t.error) { const u = t.error.url; t.error = null; if (t.wc && !t.wc.isCrashed()) t.go(u); else { if (t.wc) t.wc.reload(); else t.go(u); t.w.place(); t.w.changed(); } return; } if (t.wc) hard ? t.wc.reloadIgnoringCache() : t.wc.reload(); }
function toPage(w, page) { const a = w.active; if (a && a.page) { a.show(page); } else { const t = w.tabs.find((x) => x.page === page); if (t) w.select(t.id); else w.add({ page }); } }
function mark(w) { const t = w.active; if (!t || t.page || !/^https?:/.test(t.url)) return; const i = bookmarks.findIndex((b) => b.url === t.url); if (i >= 0) bookmarks.splice(i, 1); else bookmarks.push({ url: t.url, title: t.title || A.host(t.url), t: Date.now(), b: true }); marked(); }
function marked() { store.save('bookmarks'); for (const x of wins) { x.changed(); x.send('lists'); } }
/* Zakładki zaimportowane w starszej wersji straciły układ folderów: jeśli ta sama przeglądarka nadal tu jest, układamy je tak jak w niej. Raz. */
function tidyMarks() {
  if (cfg.tidy) return; cfg.tidy = true; store.save('settings'); const lost = new Set(bookmarks.filter((x) => MARKS.old(x) && x.f).map((x) => MARKS.key(x.url))); if (!lost.size) return; let best = null;
  for (const src of IMPORT.sources()) try { const m = IMPORT.read(src, app.getPath('userData')).marks, n = new Set(m.map((x) => MARKS.key(x.url)).filter((k) => lost.has(k))).size; if (!best || n > best.n) best = { src, m, n }; } catch (e) { console.warn('Zakładki', e.message); }
  if (!best || best.n * 2 < lost.size) return; const have = new Set(bookmarks.map((x) => MARKS.key(x.url))); MARKS.addMarks(bookmarks, best.m.filter((x) => have.has(MARKS.key(x.url)))); addIcons(best.src); marked();
}
function addIcons(src) { const want = new Set(bookmarks.map((x) => iconKey(x.url)).filter((h) => h && !icons[h])), got = IMPORT.icons(src, want, iconKey, app.getPath('userData')); Object.assign(icons, got); store.save('icons'); }

/* ───── polecenia interfejsu ───── */
const pick = (x) => ({ url: x.url, title: x.title || A.host(x.url), t: x.t, icon: icons[iconKey(x.url)] || '' });
const COMMANDS = {
  hello: (w, l) => { w.ready = true; setTimeout(() => { for (const a of asks.values()) if (a.w === w) w.send('ask', a.o); }, 0); if (I18N.CODES.includes(l)) lang = l; w.changed(); return { engines: Object.fromEntries(Object.entries(A.ENGINES).map(([k, v]) => [k, v[0]])), cfg: publicCfg(), downloads: publicDownloads(w.priv), update: updateTo, version: app.getVersion() }; },
  lang: (w, l) => { if (I18N.CODES.includes(l)) lang = l; for (const x of wins) x.changed(); },
  rect: (w, r) => { if (r && ['x', 'y', 'width', 'height'].every((k) => Number.isFinite(r[k]) && r[k] >= 0 && r[k] < 20000)) { const z = w.ui.webContents.getZoomFactor(); w.rect = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.round(v * z)])); w.place(); } },
  sideRect: (w, r) => { const ok = r && ['x', 'y', 'width', 'height'].every((k) => Number.isFinite(r[k]) && r[k] >= 0 && r[k] < 20000) && r.width > 0 && r.height > 0, z = w.ui.webContents.getZoomFactor(); w.sideRect = ok ? { x: Math.round(r.x * z), y: Math.round(r.y * z), width: Math.round(r.width * z), height: Math.round(r.height * z) } : null; w.place(); },
  side: (w, p) => w.panel(p === true ? OKNA.clean(store.get('panel', {})) || programOf('notepad') : p), sideClose: (w) => { if (w.side) { w.side.next = null; w.side.shut(); } }, sideFocus: (w) => { const t = w.side && w.side.tab; if (t && t.wc && !t.error) t.wc.focus(); }, sideReload: (w) => { if (w.side) reload(w.side.tab); },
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
  show: (w, p) => { if (p === 'home') { if (w.active) w.active.show('home'); } else if (['bookmarks', 'history', 'downloads', 'passwords', 'import', 'apps'].includes(p)) toPage(w, p); },
  openIn: (w, id, app) => { const d = downloads.find((x) => x.id === id); if (d && d.state === 'done' && PROG.forFile(d.path).includes(app)) return openIn(w, d.path, app); },
  pdfIn: (w, app) => { const t = w.active; if (t && t.wc && !t.page && ['pdf-reader', 'pdf-editor'].includes(app)) return pdfIn(w, t, app); },
  program: (w, p) => !!openProgram(p), shortcut: (w, p) => shortcut(w, p),
  programMenu: (w, p) => { if (!OKNA.clean(p)) return; Menu.buildFromTemplate([{ label: T('Otwórz w nowej karcie'), click: () => w.add({ url: p.url, after: w.active }) }, { label: T('Otwórz w panelu bocznym'), click: () => w.panel(p) }, ...(w.priv ? [] : [{ label: T('Otwórz w osobnym oknie'), click: () => openProgram(p) }]), { type: 'separator' }, { label: T('Utwórz skrót na pulpicie'), click: () => shortcut(w, p) }]).popup({ window: w.win }); },
  mark: (w) => mark(w), window: (w, priv) => { openWindow({ priv: !!priv }); }, full: (w) => toggleFull(w),
  print: (w) => { const t = w.active; if (t && t.wc && !t.page) t.wc.print(); }, pdf: (w) => { if (w.active) return w.active.pdf(); }, devtools: (w) => { const t = w.active; if (t && t.wc && !t.page) t.wc.openDevTools(); }, zoom: (w, s) => { if (w.active && [-1, 0, 1].includes(s)) w.active.setZoom(s); },
  find: (w, s, o) => { const t = w.active; if (!t || !t.wc) return; if (!s) t.wc.stopFindInPage('clearSelection'); else t.wc.findInPage(String(s).slice(0, 500), { forward: !o || o.forward !== false, findNext: !!(o && o.first) }); },
  proceed: async (w) => { const t = w.active, e = t && t.error; if (!e || e.kind !== 'danger') return; const h = A.host(e.url); if (e.why === 'family') { if (!(await parent(w))) return; cfg.familyAllow = [...new Set([...cfg.familyAllow, h])]; store.save('settings'); } else if (cfg.family) { if (!(await parent(w))) return; passed.add(h); } else passed.add(h); if (t.error === e) t.go(e.url); },
  guard: async (w, on) => { if (!on && cfg.family && !(await parent(w))) return publicCfg(); cfg.guard = !!on; store.save('settings'); return publicCfg(); },
  family: async (w, on) => {
    if (on && !cfg.family) { const r = await w.ask({ text: T('Ustal hasło rodzica. Tryb rodzinny blokuje pornografię, drastyczne nagrania i hazard, włącza bezpieczne wyszukiwanie i ograniczony YouTube oraz wyłącza okna prywatne i pobieranie programów. Żaden filtr nie zatrzyma wszystkiego.'), secret: true, twice: true, min: 4, yes: T('OK'), no: T('Anuluj') }); if (!r || !r.pass || r.pass.length < 4) return publicCfg(); cfg.familyPass = F.seal(r.pass); cfg.family = true; for (const x of [...wins]) if (x.priv) x.win.close(); store.save('settings'); loadGuard(); for (const x of wins) for (const t of x.tabs) { const d = !t.page && danger(t.url); if (d) t.warn(t.url, d); } refreshGuard().catch(() => {}); say(T('Gotowe'), w); }
    else if (!on && cfg.family && (await parent(w))) { cfg.family = false; delete cfg.familyPass; store.save('settings'); say(T('Gotowe'), w); } return publicCfg();
  },
  vault: async (w, on) => {
    if (on && !VAULT) { const r = await w.ask({ text: T('Zalogowane konta zostaną zaszyfrowane Twoim hasłem, więc skradziony plik nic nie da złodziejowi. Sejf nie zatrzyma wirusa, który działa w czasie przeglądania. Zapomnianego hasła nie da się odzyskać. Program uruchomi się ponownie.'), secret: true, twice: true, min: 8, yes: T('OK'), no: T('Anuluj') }); if (!r || !r.pass || r.pass.length < 8) return publicCfg(); const list = await allCookies(); await vault.create(r.pass); vault.save(list); for (const s of [webSession(), fbSession()]) { await s.clearStorageData(); await s.clearCache(); await s.cookies.flushStore(); } restart(); }
    else if (!on && VAULT) { let list = null; for (let bad = false; !list; bad = true) { const r = await w.ask({ text: (bad ? T('Nieprawidłowe hasło') + '\n' : '') + T('Podaj hasło do sejfu logowania'), secret: true, yes: T('OK'), no: T('Anuluj') }); if (!r || typeof r !== 'object') return publicCfg(); list = await vault.open(r.pass); } if (vaultTimer) list = await allCookies(); await putCookies(list, session.fromPartition('persist:web'), session.fromPartition('persist:facebook')); vault.remove(); restart(); } return publicCfg();
  },
  answer: (w, id, v) => { const a = asks.get(id); if (a && a.w === w) { asks.delete(id); a.done(v === true || v === false || v === null || v === 'never' ? v : v && typeof v === 'object' ? { user: String(v.user || ''), pass: String(v.pass || '') } : null); } },
  suggest: (w, q) => { q = String(q || '').trim().toLowerCase(); if (!q) return []; const seen = new Set(), out = []; const words = q.split(/\s+/); for (const [list, star] of [[bookmarks, true], [w.priv ? [] : history, false]]) for (const x of list) { if (out.length >= 6) break; const s = (x.title + ' ' + x.url).toLowerCase(), key = x.url.replace(/[#/]+$/, ''); if (!seen.has(key) && words.every((v) => s.includes(v))) { seen.add(key); out.push({ ...pick(x), star }); } } return out; },
  home: (w) => { const n = new Map(); if (!w.priv) for (const x of history.slice(0, 3000)) { let o; try { o = new URL(x.url).origin; } catch { continue; } const e = n.get(o) || { url: o + '/', title: A.host(x.url), n: 0 }; e.n++; n.set(o, e); } return { pins: pins.map(pick), wall: cfg.wall, marks: bookmarks.slice(0, 24).map(pick), top: [...n.values()].sort((a, b) => b.n - a.n).slice(0, 12).map(pick), blocked: cfg.blocked }; },
  pinPut: (w, old, v) => { const r = PIN.put(pins, String(old || ''), v); if (r) say(r === 'max' ? T('Skrótów może być najwyżej {n}.', { n: PIN.MAX }) : T('To nie wygląda na adres strony.'), w); else store.save('pins'); return !r; }, pinDel: (w, u) => { PIN.remove(pins, u); store.save('pins'); }, pinLeft: (w, u) => { PIN.left(pins, u); store.save('pins'); },
  pinPage: (w) => { const t = w.active; if (t && !t.page && /^https?:/.test(t.url) && COMMANDS.pinPut(w, '', { url: t.url, title: PIN.short(t.title, t.url) })) say(T('Dodano do skrótów na stronie startowej'), w); },
  wall: () => store.get('wall', {}).img || '', wallSet: (w, id, img) => { if (!PIN.WALLS.includes(id) || (id === 'own' && !PIN.picture(img))) return false; store.set('wall', id === 'own' ? { img } : {}); cfg.wall = id; store.save('settings'); return true; },
  bookmarks: () => bookmarks.map((x, i) => ({ ...pick(x), i, f: x.f || '', ...MARKS.at(x) })), markEdit: (w, i, u, v) => { const r = MARKS.edit(bookmarks, i, u, v); if (r) marked(); else say(T('To nie wygląda na adres strony.'), w); return r; }, markFolder: (w, to, name) => { const n = MARKS.folder(bookmarks, to, name); if (n) marked(); return n; }, markMove: (w, what, to, before) => { const r = MARKS.move(bookmarks, what, to, before); if (r) marked(); return r; },
  chrome: (w, color, symbolColor) => { if (BAR && [color, symbolColor].every((c) => /^#[0-9a-f]{6}$/i.test(c))) try { w.win.setTitleBarOverlay({ color, symbolColor, height: BAR }); } catch { /* bez belki */ } }, history: (w, q) => { q = String(q || '').toLowerCase(); return history.filter((x) => !q || (x.title + ' ' + x.url).toLowerCase().includes(q)).slice(0, 500).map(pick); },
  unmark: (w, u, i) => { if (MARKS.remove(bookmarks, u, i)) marked(); }, forget: async (w, u, t) => { if (cfg.family && !(await parent(w))) return; const i = history.findIndex((x) => x.url === u && x.t === t); if (i >= 0) history.splice(i, 1); store.save('history'); },
  clear: async (w, what) => {
    if (cfg.family && !(await parent(w))) return false;
    if (what === 'history') { history.length = 0; store.save('history'); const inUse = new Set(bookmarks.concat(pins).map((b) => iconKey(b.url))); for (const k in icons) if (!inUse.has(k)) delete icons[k]; store.save('icons'); store.set('session', []); for (const x of wins) { x.closed = []; x.changed(); } }
    if (what === 'cookies') for (const s of [webSession(), fbSession()]) { await s.clearStorageData(); await s.clearCache(); await s.clearAuthCache(); }
    return true;
  },
  /* zakładki i historia z innych przeglądarek */
  importList: () => IMPORT.sources().map(({ id, name, profile }) => ({ id, name, profile })),
  importRun: async (w, id) => {
    const src = IMPORT.sources().find((x) => x.id === id); if (!src) return false; let r; const tmp = app.getPath('userData');
    try { r = IMPORT.read(src, tmp); } catch (e) { console.warn('Import', e.message); say(T('Nie udało się odczytać danych. Zamknij {n} i spróbuj ponownie.', { n: src.name }), w); return false; }
    const m = MARKS.addMarks(bookmarks, r.marks), h = MARKS.addHistory(history, r.history, 8000); addIcons(src); store.save('history'); marked(); say(T('Zaimportowano: zakładki {m}, historia {h}', { m, h }), w); return { m, h };
  },
  importFile: async (w) => {
    const r = TEST ? { filePaths: [path.join(TEST, 'zakladki.html')] } : await dialog.showOpenDialog(w.win, { properties: ['openFile'], filters: [{ name: 'HTML', extensions: ['html', 'htm'] }] }), f = r.filePaths[0]; if (!f) return false; let m;
    try { if (fs.statSync(f).size > 5e7) throw new Error('za duży'); m = MARKS.addMarks(bookmarks, MARKS.parse(fs.readFileSync(f, 'utf8'))); } catch { say(T('To nie jest plik z zakładkami.'), w); return false; }
    marked(); say(T('Zaimportowano: zakładki {m}, historia {h}', { m, h: 0 }), w); return { m, h: 0 };
  },
  download: (w, act, id) => {
    if (act === 'clear') { downloads.splice(0, downloads.length, ...downloads.filter((d) => liveDownloads.has(d.id) || (d.priv && !w.priv))); keepDownloads(); return tell('downloads', true); }
    const i = downloads.findIndex((d) => d.id === id), d = downloads[i], l = liveDownloads.get(id); if (!d) return;
    if (act === 'pause' && l) l.item.pause(); if (act === 'resume' && l) l.item.resume(); if (act === 'cancel' && l) l.item.cancel();
    if (act === 'remove' && !l) { downloads.splice(i, 1); keepDownloads(); } if (act === 'folder') shell.showItemInFolder(d.path);
    if (act === 'open' && d.state === 'done') { if (RISKY.test(d.path)) openRisky(w, d); else shell.openPath(d.path); }
    tell('downloads', true);
  },
  cfg: async (w, k, v) => { if ((k === 'adblock' || k === 'social') && !v && cfg.family && !(await parent(w))) return publicCfg(); if (k === 'familyAllow' && typeof v === 'string' && (await parent(w))) cfg.familyAllow = cfg.familyAllow.filter((x) => x !== v); if (k === 'engine' && Object.hasOwn(A.ENGINES, v)) cfg.engine = v; if (k === 'sleep' && ['auto', '5', '60', 'off'].includes(v)) cfg.sleep = v; if (k === 'consent' && ['reject', 'ask', 'accept'].includes(v)) cfg.consent = v; if (['adblock', 'restore', 'social', 'socialAds', 'socialBar', 'marksBar', 'cookies3', 'passwords'].includes(k) && typeof v === 'boolean') cfg[k] = v; if (k === 'cookies3') say(T('Zmiana zadziała po ponownym uruchomieniu przeglądarki.'), w); if (k === 'dns' && (v === 'off' || Object.hasOwn(DNS, v))) { cfg.dns = v; applyDns(); } if (k === 'fbBox' && typeof v === 'boolean' && v !== cfg.fbBox) { await moveBox(v); cfg.fbBox = v; for (const x of wins) for (const t of x.tabs) if (t.wc && t.stray(t.url)) t.move('', t.wc.navigationHistory.getActiveIndex()); } if (k === 'perm' && typeof v === 'string') delete cfg.perms[v]; store.save('settings'); for (const x of wins) x.changed(); return publicCfg(); },
  /* hasła: lista dla otwartej strony, wypełnianie, generator i strona „Hasła” */
  keys: async (w) => { const t = w.active, fs1 = t ? t.frames() : []; if (!fs1.length) return null; if (pw.exists() && !(await pwOpen(w))) return null; const seen = new Set(), list = []; if (!pw.locked()) for (const f of fs1) { const m = pw.match(f.f.url); for (const [l, near] of [[m.exact, false], [m.near, true]]) for (const e of l) if (!seen.has(e.id)) { seen.add(e.id); list.push({ id: e.id, user: e.user, site: e.site, near }); } } return { list: list.slice(0, 30), pass: fs1.some((f) => f.kind !== 'user') }; },
  fill: async (w, id) => {
    const t = w.active; if (!t || !(await pwOpen(w))) return; const e = pw.get(id), all = t.frames(), exact = all.filter((f) => e && pw.match(f.f.url).exact.includes(e)); let to = exact; if (!e) return;
    if (!to.length) { to = all.filter((f) => pw.match(f.f.url).near.includes(e)); if (!to.length || !(await w.ask({ text: T('To hasło zapisano dla {n}. Wypełnić je na tej stronie?', { n: e.site }) + '\n' + to[0].site, yes: T('Wypełnij'), no: T('Anuluj') }))) return; }
    const now = t.frames(); for (const x of to) if (now.some((n) => n.f === x.f && n.site === x.site)) x.f.send('pw-fill', { user: e.user, pass: e.pass }); // adres ramki sprawdzamy jeszcze raz tuż przed wysłaniem
    if (t.wc) t.wc.focus();
  },
  generate: async (w) => { const t = w.active, f = t && t.frames().find((x) => x.kind !== 'user'); if (!f) return; const url = f.f.url; if (!(await pwOpen(w))) return; const x = t.frames(f.site).find((n) => n.f === f.f); if (!x) return; const pass = P.generate(), old = pw.match(url).exact.find((e) => !e.user); if (old) pw.edit(old.id, { pass }); else pw.put({ url, pass }); x.f.send('pw-fill', { pass, fresh: true }); say(T('Hasło wpisane i zapisane'), w); if (t.wc) t.wc.focus(); },
  random: () => P.generate(),
  pwAll: () => (pw.locked() ? { locked: true, exists: pw.exists() } : (pwTouch(), { list: pw.all().map((e) => ({ id: e.id, url: e.url, site: e.site, user: e.user, title: e.title, icon: icons[iconKey(e.url)] || '' })).sort((a, b) => (a.site || a.title).localeCompare(b.site || b.title)) })),
  pwUnlock: (w) => pwOpen(w), pwLock: () => pwLock(),
  pwGet: (w, id) => { const e = pw.get(id); if (e) pwTouch(); return e ? e.pass : ''; }, pwCopy: async (w, id, what) => { const e = pw.get(id); if (!e) return; pwTouch(); if (what === 'user') { clipPass = ''; await clipboard.writeText(e.user); say(T('Skopiowano'), w); } else { await copySecret(e.pass); say(T('Skopiowano. Schowek wyczyści się za 30 sekund.'), w); } },
  pwPut: async (w, id, v) => { if (!v || typeof v !== 'object' || !(await pwOpen(w))) return; const x = { url: String(v.url || ''), user: String(v.user || ''), pass: String(v.pass || '') }; if (id) pw.edit(id, x); else if (x.pass) pw.put(x); }, pwDel: async (w, id) => { const e = pw.get(id); if (e && (await w.ask({ text: T('Usunąć to hasło?') + '\n' + pwName(e), yes: T('Usuń'), no: T('Anuluj') })) && !pw.locked()) pw.remove(id); },
  pwCheck: async () => { if (pw.locked()) return null; pwTouch(); return pw.check(fetchText); },
  pwImport: async (w) => {
    if (!(await w.ask({ text: T('W starej przeglądarce wyeksportuj hasła do pliku CSV, a potem wybierz go tutaj. Działa też CSV z Bitwarden i KeePassXC.'), yes: T('Wybierz plik'), no: T('Anuluj'), safe: true })) || !(await pwOpen(w))) return;
    const r = TEST ? { filePaths: [path.join(TEST, 'import.csv')] } : await dialog.showOpenDialog(w.win, { properties: ['openFile'], filters: [{ name: 'CSV, JSON', extensions: ['csv', 'json'] }] }), f = r.filePaths[0]; if (!f) return; let n = 0;
    try { if (fs.statSync(f).size > 3e7) throw new Error('za duży'); const items = P.parseImport(fs.readFileSync(f, 'utf8')); if (!(await pwOpen(w))) return; n = pw.merge(items); } catch { await w.ask({ text: T('Nie udało się odczytać pliku. Wybierz plik CSV z przeglądarki, Bitwarden lub KeePassXC.'), yes: T('OK'), no: T('Anuluj') }); return; }
    if (await w.ask({ text: T('Zaimportowane hasła: {n}', { n }) + '\n\n' + T('Usunąć plik {n}? Są w nim hasła zapisane otwartym tekstem.', { n: path.basename(f) }), yes: T('Usuń'), no: T('Nie teraz'), safe: true })) try { fs.unlinkSync(f); } catch (e) { say(e.message, w); }
  },
  pwExport: async (w) => { const r = await w.ask({ text: T('Plik będzie zawierał wszystkie hasła otwartym tekstem. Po przeniesieniu usuń go.') + '\n\n' + T('Podaj hasło główne'), secret: true, yes: T('Eksportuj'), no: T('Anuluj') }); if (!r || typeof r !== 'object') return; if (!(await pw.open(r.pass))) return say(T('Nieprawidłowe hasło'), w); pwTouch(); const f = freeName(saveDir(), 'hasla.csv'); fs.writeFileSync(f, pw.csv(), { mode: 0o600 }); say(T('Zapisano: {n}', { n: path.basename(f) }), w); shell.showItemInFolder(f); },
  pwMaster: async (w) => { for (let bad = false; ; bad = true) { const r = await w.ask({ text: (bad ? T('Nieprawidłowe hasło') + '\n' : '') + T('Podaj hasło główne'), secret: true, yes: T('OK'), no: T('Anuluj') }); if (!r || typeof r !== 'object') return; if (await pw.open(r.pass)) break; } pwTouch(); const n = await w.ask({ text: T('Ustal hasło główne. Zaszyfruje wszystkie zapisane hasła na tym urządzeniu. Zapomnianego hasła głównego nie da się odzyskać.'), secret: true, twice: true, min: 8, yes: T('OK'), no: T('Anuluj') }); if (!n || !n.pass || n.pass.length < 8 || pw.locked()) return; await pw.create(n.pass); say(T('Gotowe'), w); },
  site: async (w, h, block) => { if (!block && cfg.family && !(await parent(w))) return publicCfg(); h = String(h || '').replace(/^www\./, '').toLowerCase(); if (!/^[\p{L}\p{N}.:[\]_-]+$/u.test(h)) return publicCfg(); cfg.off = block ? cfg.off.filter((x) => !(h === x || h.endsWith('.' + x))) : [...new Set([...cfg.off, h])]; store.save('settings'); const t = w.active; if (t && t.wc && !t.page && A.host(t.url) === h) t.wc.reload(); w.changed(); return publicCfg(); },
  lists: async () => { await Promise.all([shield.refresh(true), refreshGuard(true)]); return publicCfg(); },
  setDefault: () => { if (WIN === 6) execFile('control.exe', ['/name', 'Microsoft.DefaultPrograms', '/page', 'pageDefaultProgram']); else if (WIN >= 10) shell.openExternal('ms-settings:defaultapps?registeredAppMachine=' + encodeURIComponent('Web Browser by Paker')); else { app.setAsDefaultProtocolClient('http'); app.setAsDefaultProtocolClient('https'); say(T('Gotowe')); } },
};
const publicCfg = () => ({ portable: !!PORTABLE, own: OLD || !!PORTABLE, engine: cfg.engine, adblock: cfg.adblock, consent: cfg.consent, restore: cfg.restore, sleep: cfg.sleep, off: cfg.off, perms: Object.keys(cfg.perms), lists: shield.date(), guard: cfg.guard, social: cfg.social, socialAds: cfg.socialAds, socialBar: cfg.socialBar, marksBar: cfg.marksBar, fbBox: cfg.fbBox, cookies3: cfg.cookies3, dns: cfg.dns, passwords: cfg.passwords, family: cfg.family, familyAllow: cfg.familyAllow, vault: VAULT });
function restart() { store.flushAll(); if (TEST) { app.emit('paker-restart'); return; } app.relaunch(); quitting = true; app.quit(); }
ipcMain.handle('ui', (e, cmd, ...a) => { const w = [...wins].find((x) => x.ui.webContents === e.sender); if (!w || !e.senderFrame || e.senderFrame !== e.sender.mainFrame || e.senderFrame.url.split(/[?#]/)[0] !== UI || !Object.hasOwn(COMMANDS, cmd)) return null; return COMMANDS[cmd](w, ...a); });
const S = require('./lib/oszustwa'), lib = (f) => fs.readFileSync(path.join(__dirname, 'lib', f), 'utf8').trim(), SOCIAL = lib('oszustwa.js') + '\n;' + lib('social.js'), GOOD = G.BRANDS.flatMap((b) => b.ok).filter((d) => d.includes('.')).concat('gov.pl', 'google.com', 'youtube.com', 'youtu.be', 'pakersoft.com'), end = TEST ? '(com|org|pl|test)' : '(com|org|pl)';
const FEED = new RegExp('(^|\\.)((facebook|instagram|x|twitter|threads|linkedin|reddit|tiktok)\\.' + end + '|threads\\.net|pinterest\\.[a-z.]{2,6})$'), CHAT = new RegExp('(^|\\.)(facebook|messenger|instagram|web\\.whatsapp|web\\.telegram|discord|olx|vinted|allegrolokalnie|linkedin|app\\.slack|teams\\.microsoft|teams\\.live|web\\.snapchat|gg)\\.' + end + '$');
function socialCode(url) {
  const host = A.host(url), chat = CHAT.test(host); if (!chat && !FEED.test(host)) return '';
  const text = { ad: T('Reklama ukryta. Kliknij, aby pokazać.'), scam: T('To wygląda na oszustwo: fałszywa inwestycja. Kliknij, aby mimo to pokazać.'), ask: T('Ta wiadomość może być oszustwem. Zadzwoń do tej osoby, zanim wyślesz pieniądze lub kod: jej konto mogło zostać przejęte.'), code: T('Stop: wygląda na to, że wysyłasz kod BLIK. Zadzwoń najpierw do tej osoby. Po podaniu kodu pieniędzy zwykle nie da się odzyskać.'), send: T('Wyślij mimo to'), shop: T('Uwaga: przenoszenie rozmowy poza serwis albo link „do odbioru pieniędzy” to typowe oszustwo na sprzedających.'), ok: T('Rozumiem') };
  return SOCIAL + '(' + JSON.stringify({ host, chat, wide: true, good: GOOD, kinds: S.pack(lang), ads: cfg.socialAds && cfg.adblock && !siteOff(host), bar: cfg.socialBar, text, test: !!TEST, ...G.social }) + ')';
}
const pageFrame = (e) => { const f = e.senderFrame; return f && tabOf(e.sender.id) ? f : null; };
ipcMain.on('shield-start', (e) => { let r = null; try { const f = pageFrame(e); if (f) { const main = f === e.sender.mainFrame; r = shield.start(f.url, main ? f.url : f.top && f.top.url) || { css: '', script: '', procedural: [], hide: [], skip: [] }; const t = main && tabOf(e.sender.id); if (t && t.store) { if (f.origin === t.store.origin) r.store = t.store.data; t.store = null; } r.guard = cfg.guard; if (cfg.guard && cfg.social && main) r.social = socialCode(f.url); } } catch (x) { console.warn('Blokada:', x.message); } e.returnValue = r; });
ipcMain.handle('shield-dom', (e, dom) => { try { const f = pageFrame(e); return f ? shield.generic(f.url, f === e.sender.mainFrame ? f.url : f.top && f.top.url, dom) : ''; } catch { return ''; } });

ipcMain.on('page-signals', (e, sig) => { const f = pageFrame(e), t = f && tabOf(e.sender.id); if (t) try { t.judge(f.url, f === e.sender.mainFrame, sig); } catch (x) { console.warn('Ocena strony:', x.message); } });
ipcMain.on('pw-form', (e, k) => { const f = pageFrame(e), t = f && tabOf(e.sender.id); if (t) t.form(f, ['login', 'new', 'user'].includes(k) ? k : ''); });
ipcMain.on('pw-typed', (e, on) => { const f = pageFrame(e), t = f && tabOf(e.sender.id); if (t) t.typed[on ? 'add' : 'delete'](f.processId + ':' + f.routingId); });
ipcMain.on('pw-save', (e, d) => { const f = pageFrame(e), t = f && tabOf(e.sender.id); if (t && f.origin !== 'null') t.sent(f.url, d); });

/* ───── start ───── */
async function unlock(w, urls) {
  for (let bad = false; ; bad = true) { const r = await w.ask({ text: (bad ? T('Nieprawidłowe hasło') + '\n' : '') + T('Podaj hasło do sejfu logowania'), secret: true, yes: T('OK'), no: T('Bez logowania') }); if (!r || typeof r !== 'object') break; const list = await vault.open(r.pass); if (list) { if (pw.exists() && (await pw.open(r.pass).catch(() => false))) pwTouch(); await putCookies(list, w.ses, prepare(fbSession())); for (const s of [w.ses, fbSession()]) s.cookies.on('changed', () => { if (!vaultTimer) vaultTimer = setTimeout(() => saveVault().catch(() => {}), 4000); }); break; } }
  if (vault.unlocked()) { const on = restoreTabs(w); if (on) { const home = w.tabs.find((t) => t.page === 'home' && !t.url); w.select(on.id); if (home) w.close(home.id); } } for (const u of urls) w.add({ url: u });
}
const urlsFrom = (argv) => argv.slice(1).filter((a) => typeof a === 'string' && !a.startsWith('-')).map((a) => (/^https?:\/\//i.test(a) ? a : /\.(html?|pdf|svg|xhtml)$/i.test(a) && path.isAbsolute(a) && fs.existsSync(a) ? pathToFileURL(a).href : '')).filter(Boolean);
async function fetchText(url) { const r = await session.fromPartition('filter-lists').fetch(url, { signal: AbortSignal.timeout(60000), credentials: 'omit', cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }
async function checkUpdate() { try { const v = JSON.parse(await fetchText(`https://api.github.com/repos/${REPO}/releases/latest`)).tag_name.replace(/^v/, ''), n = (s) => s.split('.').reduce((a, x) => a * 1000 + (+x || 0), 0); if (/^\d+\.\d+\.\d+$/.test(v) && n(v) > n(app.getVersion())) { updateTo = v; for (const w of wins) w.send('update', v); } } catch { /* bez sieci */ } }
async function oldNotice() { const w = [...wins][0]; if (w && (await w.ask({ text: T('Ten Windows nie dostaje już poprawek bezpieczeństwa i żadna przeglądarka tego nie naprawi. Do przeglądania stron wystarczy, ale do banku i ważnych kont loguj się na nowszym komputerze lub telefonie.'), yes: T('Rozumiem'), no: T('Nie teraz'), safe: true })) === true) { cfg.oldWarned = true; store.save('settings'); } }
if (!app.requestSingleInstanceLock()) app.quit();
else {
  Menu.setApplicationMenu(null);
  app.on('second-instance', (e, argv) => { const u = urlsFrom(argv), had = [...wins].some(plain), p = programOf(OKNA.argOf(argv)); if (argv.includes('--private')) return void openWindow({ priv: true, urls: u }); if (p) return void openProgram(p); const w = browse(u); if (had && !u.length) w.add(); });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', (e) => { quitting = true; if (vault.unlocked() && !vaultDone) { e.preventDefault(); saveVault().catch(() => {}).finally(() => { vaultDone = true; app.quit(); }); } const w = [...wins].reverse().find(plain); if (w) saveSession(w); store.flushAll(); });
  app.on('will-quit', () => { cfg.blocked = Math.round(cfg.blocked); store.save('settings'); store.flushAll(); });
  // Nieprawidłowy certyfikat zawsze zatrzymuje stronę – nie ma obejścia.
  app.on('certificate-error', (e, wc, url, err, cert, cb) => { e.preventDefault(); cb(false); });
  app.whenReady().then(async () => {
    applyDns(); powerMonitor.on('lock-screen', pwLock); powerMonitor.on('suspend', pwLock); if (!cfg.fbMoved) { if (cfg.fbBox && !VAULT) await moveBox(true).catch((e) => console.warn('Facebook:', e.message)); cfg.fbMoved = true; store.save('settings'); }
    lang = I18N.code(app.getLocale());
    shield = require('./lib/shield').create({ dir: app.getPath('userData'), fetchText, enabled: () => cfg.adblock, cookies: () => cfg.consent === 'reject', gate, rewrite: (u) => family.safeUrl(u), headers: (u) => ({ ...family.headers(u), ...(GOOGLE.test(A.host(u)) ? { 'User-Agent': FULL_UA } : {}) }), isOff: siteOff, onBlocked: (id, url) => { cfg.blocked++; store.save('settings'); const t = tabOf(id); if (t) { t.blocked++; if (TEST) (t.log = t.log || []).push(url); t.w.changed(); } } });
    loadGuard(); const urls = urlsFrom(process.argv);
    const priv = process.argv.includes('--private'), prog = priv || urls.length ? null : programOf(OKNA.argOf(process.argv)), back = !VAULT && !priv && reopenWork(urls);
    if (prog) openProgram(prog); else if (VAULT) unlock(openWindow(), urls); else if (!back) openWindow({ urls, restore: true, priv });
    require('./wznowienie.js')(app, keepWork);
    setInterval(() => napTabs(), 60e3); if (OLD && !cfg.oldWarned && ((!TEST && WIN && WIN < 10) || process.env.PAKER_OLD === 'notice')) oldNotice(); if (!TEST) setTimeout(tidyMarks, 1200);
    if (!process.env.PAKER_TEST_OFFLINE) { setTimeout(() => { refreshGuard().catch(() => {}); shield.refresh(); }, 1500); setInterval(() => { refreshGuard().catch(() => {}); shield.refresh(); }, 1800e3); setTimeout(checkUpdate, 8000); setInterval(checkUpdate, 12 * 3600e3); }
  });
}
module.exports = { ruszaj: () => { quitting = false; }, browse, openProgram, programOf, keepWork, reopenWork, tidyMarks, bookmarks, napTabs, napAfter, fetchText, wins, openWindow, vault, saveVault, refreshGuard, danger, pw, pwLock, clipFocus, clipBlur, sizes: () => [cert.size, threats.size, family.size()], shield: () => shield, cfg, store };
