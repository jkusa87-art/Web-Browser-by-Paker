'use strict';
/* Strażnik: zatrzymuje strony oszustów i (w trybie rodzinnym) strony dla dorosłych. Ocena odbywa się w telefonie, adresy nigdzie nie są wysyłane. */
const G = Paker('./guard'), S = Paker('./oszustwa'), GOOD = G.BRANDS.flatMap((b) => b.ok).filter((d) => d.includes('.')).concat('gov.pl', 'google.com', 'youtube.com', 'youtu.be', 'pakersoft.com'), F = Paker('./family'), T = (k, v) => PakerI18n.t(lang, k, v); let lang = 'en';
const cfg = { guard: true, social: true, socialAds: true, socialBar: false, adblock: true, family: false, familyAllow: [], tv: false }, passed = new Set(), sig = new Map(), family = F.create({ config: () => cfg });
const H = F.HAGEZI, LISTS = [['cert', 'https://hole.cert.pl/domains/v2/domains.txt', 1, 100], ['t0', H + 'tif.mini-onlydomains.txt', 12, 1000], ['t1', H + 'fake-onlydomains.txt', 12, 1000]]; let cert = new Set(), threats = new Set();
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } }, STOP = browser.runtime.getURL('stop.html');
/* ocena samego adresu serwera powtarza się przy każdym skrypcie strony, więc wynik jest zapamiętany */
const known = new Map();
function danger(url) {
  if (!/^https?:/i.test(url || '')) return null; if (family.blocked(url)) return { why: 'family' }; const h = host(url); if (!cfg.guard || passed.has(h)) return null;
  if (known.has(h)) return known.get(h); const x = judge(url, h); if (known.size > 3000) known.clear(); known.set(h, x); return x;
}
function judge(url, h) { if (F.has(cert, h)) return { why: 'cert' }; const a = G.address(url); if (a && a.official) return null; if (F.has(threats, h)) return { why: 'list' }; return a && a.kind === 'fake' ? { why: 'fake', name: a.name } : null; }
const stop = (url, x) => STOP + '?' + new URLSearchParams({ u: url, w: x.why, n: x.name || '', l: lang });
const ALL = { urls: ['http://*/*', 'https://*/*'] };
browser.webRequest.onBeforeRequest.addListener((d) => {
  const main = d.type === 'main_frame'; if (!main && !cfg.family && d.type !== 'sub_frame' && d.type !== 'script') return {}; if (main) sig.delete(d.tabId);
  const x = danger(d.url); if (x) return main ? { redirectUrl: stop(d.url, x) } : { cancel: true }; const safe = main && family.safeUrl(d.url); return safe ? { redirectUrl: safe } : {};
}, ALL, ['blocking']);
browser.webRequest.onBeforeSendHeaders.addListener((d) => { const h = family.headers(d.url); if (!h) return {}; const r = d.requestHeaders; for (const [name, value] of Object.entries(h)) r.push({ name, value }); return { requestHeaders: r }; }, ALL, ['blocking', 'requestHeaders']);

/* listy ostrzeżeń */
/* Listy mają setki tysięcy wierszy: wczytujemy je po kawałku, żeby na słabym procesorze telewizora nie zatrzymać w tym czasie całej strony. */
const pause = () => new Promise((ok) => setTimeout(ok, 0)); let turn = 0;
async function fill(texts, my) { const set = new Set(); for (const t of texts) for (let i = 0; i < t.length;) { let e = i + 60000 >= t.length ? t.length : t.indexOf('\n', i + 60000); if (e < 0) e = t.length; for (const x of F.parse(t.slice(i, e))) set.add(x); i = e + 1; await pause(); if (my !== turn) return null; } return set; }
async function load() {
  const my = ++turn, s = await browser.storage.local.get(null), text = (n) => (s[n] ? s[n].text : ''); if (s.cfg) Object.assign(cfg, s.cfg); if (s.lang) lang = s.lang; if (cfg.family) family.load(F.LISTS.map((u, i) => text('f' + i)));
  const a = await fill([text('cert')], my); if (a && a.size) cert = a; const b = a && await fill([text('t0'), text('t1')], my); if (b) threats = b; known.clear(); if (b) recheck(); return s;
}
/* strony otwarte, zanim listy się wczytały */
async function recheck() { try { for (const t of await browser.tabs.query({})) { const x = danger(t.url); if (x) browser.tabs.sendMessage(t.id, { stop: stop(t.url, x) }, { frameId: 0 }).catch(() => {}); } } catch { /* brak kart */ } }
let busy = false, tries = 0; async function refresh() {
  if (busy) return; busy = true; try { const want = LISTS.concat(cfg.family ? F.LISTS.map((u, i) => ['f' + i, u, 12, 10]) : []), s = await browser.storage.local.get(want.map((x) => x[0])); let got = 0; const bad = [];
    for (const [n, u, hours, min] of want) { if (s[n] && Date.now() - s[n].at < hours * 3600e3) continue; let why = ''; for (const a of F.mirrors(u)) try { const r = await fetch(a, { cache: 'no-store', credentials: 'omit' }); if (!r.ok) throw new Error('HTTP ' + r.status); const text = await r.text(); if (F.parse(text).length < min) throw new Error('za krótka lista'); await browser.storage.local.set({ [n]: { at: Date.now(), text } }); got++; why = ''; break; } catch (e) { why = n + ': ' + e.message; } if (why) bad.push(why); } if (got) await load(); if (!bad.length) tries = 0; else if (tries < 6) setTimeout(refresh, 20e3 * 2 ** tries++); tell({ bad: bad.join('; '), type: 'lists', ok: cert.size > 1e4 && threats.size > 1e4 ? 'pelne' : 'puste', cert: cert.size, threats: threats.size, family: family.size() }); } finally { busy = false; }
}

/* strażnik Facebooka i komunikatorów: tekst ostrzeżeń w języku programu */
const FEED = /(^|\.)((facebook|instagram|x|twitter|threads|linkedin|reddit|tiktok)\.(com|org|pl)|threads\.net|pinterest\.[a-z.]{2,6})$/, CHAT = /(^|\.)(facebook|messenger|instagram|web\.whatsapp|web\.telegram|discord|olx|vinted|allegrolokalnie|linkedin|app\.slack|teams\.microsoft|teams\.live|web\.snapchat|gg)\.(com|org|pl)$/;
function social(url) { const h = host(url), chat = CHAT.test(h); if (!cfg.guard || !cfg.social || (!chat && !FEED.test(h))) return null; return { host: h, chat, wide: true, good: GOOD, kinds: S.pack(lang), ads: cfg.socialAds && cfg.adblock, bar: cfg.socialBar, text: { ad: T('Reklama ukryta. Kliknij, aby pokazać.'), scam: T('To wygląda na oszustwo: fałszywa inwestycja. Kliknij, aby mimo to pokazać.'), ask: T('Ta wiadomość może być oszustwem. Zadzwoń do tej osoby, zanim wyślesz pieniądze lub kod: jej konto mogło zostać przejęte.'), code: T('Stop: wygląda na to, że wysyłasz kod BLIK. Zadzwoń najpierw do tej osoby. Po podaniu kodu pieniędzy zwykle nie da się odzyskać.'), send: T('Wyślij mimo to'), shop: T('Uwaga: przenoszenie rozmowy poza serwis albo link „do odbioru pieniędzy” to typowe oszustwo na sprzedających.'), ok: T('Rozumiem') }, ...G.social }; }

/* rozmowa z programem i ze stronami */
let port = null, seq = 0; const waits = new Map(), tell = (m) => { if (port) port.postMessage(m); };
function connect() {
  port = browser.runtime.connectNative('paker'); port.onDisconnect.addListener(() => { port = null; });
  port.onMessage.addListener((m) => { if (m.cfg) { const was = cfg.family; for (const k of Object.keys(cfg)) if (k in m.cfg) cfg[k] = m.cfg[k]; if (m.lang) lang = m.lang; browser.storage.local.set({ cfg: { ...cfg }, lang }); if (cfg.family && !was) load().then(refresh); } if (m.answer) { const f = waits.get(m.answer); waits.delete(m.answer); if (f) f(!!m.ok); } });
  tell({ type: 'ready', base: browser.runtime.getURL(''), cert: cert.size, threats: threats.size });
}
browser.runtime.onMessage.addListener((m, s) => {
  if (s.id !== browser.runtime.id) return; const own = (s.url || '').startsWith(STOP), tab = s.tab ? s.tab.id : -1;
  if (own && m.proceed) return (async () => { const h = host(m.proceed); if (m.why === 'family' || cfg.family) { const id = ++seq, ok = await new Promise((done) => { waits.set(id, done); tell({ type: 'parent', id, host: h, save: m.why === 'family' }); }); if (!ok) return false; } if (m.why === 'family') cfg.familyAllow = [...new Set([...cfg.familyAllow, h])]; else passed.add(h); return true; })();
  if (m.pilotUp) { tell({ type: 'edge' }); return; } if (m.pilotOut) { browser.tabs.sendMessage(tab, { pilot: m.pilotOut }, { frameId: 0 }).catch(() => {}); return; }
  if (m.start) return Promise.resolve({ tv: cfg.tv, guard: cfg.guard, social: s.frameId === 0 ? social(s.url) : null });
  if (m.sig && cfg.guard) { const g = sig.get(tab) || {}; sig.set(tab, g); for (const k of ['password', 'card', 'blik', 'pesel', 'phone', 'email']) if (m.sig[k]) g[k] = true; if (s.frameId === 0) { g.text = String(m.sig.text || ''); g.title = String(m.sig.title || ''); g.url = s.url; } if (g.text === undefined || passed.has(host(g.url))) return; const x = G.page(g.url, g); if (x) browser.tabs.sendMessage(tab, { stop: stop(g.url, x) }, { frameId: 0 }).catch(() => {}); }
});
// nowsze listy pobieramy dopiero po chwili, żeby nie konkurowały z pierwszą stroną; przy pierwszym uruchomieniu od razu
load().catch(() => {}).then(() => { connect(); setTimeout(refresh, cert.size && threats.size ? 60e3 : 0); setInterval(refresh, 1800e3); });
