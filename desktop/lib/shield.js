'use strict';
/* Blokada reklam: silnik Ghostery z listami uBlock Origin i EasyList, ostrzeżenia CERT Polska.
   Jeden silnik dla wszystkich sesji; licznik i wyłącznik działają osobno dla każdej strony. */
const fs = require('fs'), path = require('path');
const { FiltersEngine, Request } = require('@ghostery/adblocker');
const { parse: domainOf } = require('tldts-experimental');
const U = 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/gh-pages/';
const LISTS = { // [adres, wymagana]
  base: [U + 'filters/filters.min.txt', true], easylist: [U + 'thirdparties/easylist.txt', true],
  privacy: [U + 'filters/privacy.min.txt', false], unbreak: [U + 'filters/unbreak.min.txt', false], quick: [U + 'filters/quick-fixes.min.txt', false],
  badware: [U + 'filters/badware.min.txt', false], easyprivacy: [U + 'thirdparties/easyprivacy.txt', false],
};
const POLISH = 'https://easylist-downloads.adblockplus.org/easylistpolish.txt';
const RESOURCES = 'https://raw.githubusercontent.com/ghostery/adblocker/master/packages/adblocker/assets/ublock-origin/resources.json';
const CERT = 'https://hole.cert.pl/domains/v2/domains.txt';
const hostOf = (u) => { try { return new URL(u).hostname; } catch { return ''; } };

/* Reguł z opcjami, których silnik nie zna (np. header=, ipaddress=), nie wolno mu podawać: odczytuje je jako wzorzec
   pasujący prawie do wszystkiego i blokuje zwykłe ramki, na przykład logowanie. */
const UNKNOWN = /[$,]~?(header|ipaddress|responseheader|urlskip|uritransform|urltransform|replace|permissions|requestheader|message|reason|to|method|from|strict1p|strict3p|cname)(=|,|$)/;
const usable = (line) => !line || /^[!\[]/.test(line) || /#[@?$%]*#/.test(line) || !(UNKNOWN.test(line) && (line[0] === '/' || line.startsWith('@@/') || /[$,](header|ipaddress|responseheader|urlskip|uritransform|urltransform|replace|permissions|requestheader)=/.test(line)));
/* Pobiera listy i składa silnik. get(url) -> tekst. */
async function build(get, polish) {
  const want = Object.values(LISTS).concat(polish ? [[POLISH, false]] : []);
  const got = await Promise.all(want.map(async ([url, must]) => {
    try { const s = await get(url); if (s.length < 200 || s.length > 3e7 || /^\s*</.test(s)) throw new Error('zła lista'); return s; } catch (e) { if (must) throw e; return ''; }
  }));
  const engine = FiltersEngine.parse(got.join('\n').split(/\r?\n/).filter(usable).join('\n'), { enableCompression: true });
  try { const r = await get(RESOURCES); JSON.parse(r); engine.updateResources(r, String(r.length) + r.slice(0, 40)); } catch { /* bez skryptów pomocniczych blokada też działa */ }
  require('./check-filters')(engine);
  return engine;
}

function create({ dir, fetchText, isOff, onBlocked, enabled }) {
  const cache = path.join(dir, 'filters.bin'), certFile = path.join(dir, 'cert.txt');
  let engine = null, date = 0, cert = new Set(), busy = null;
  const setCert = (s) => { const x = s.split(/\r?\n/).map((l) => l.trim().toLowerCase()).filter((l) => l && !/[\s#/]/.test(l)); if (x.length > 100) cert = new Set(x); };
  function load() {
    for (const f of [cache, path.join(__dirname, 'filters.bin')]) {
      try { engine = FiltersEngine.deserialize(fs.readFileSync(f)); date = f === cache ? fs.statSync(f).mtimeMs : 0; break; } catch { /* brak albo starszy format */ }
    }
    if (!engine) engine = FiltersEngine.parse(fs.readFileSync(path.join(__dirname, 'adblock-baseline.txt'), 'utf8'));
    try { setCert(fs.readFileSync(certFile, 'utf8')); } catch { /* jeszcze nie pobrana */ }
  }
  function refresh(force) {
    if (busy) return busy;
    if (!force && Date.now() - date < 12 * 3600e3) return Promise.resolve(true);
    busy = (async () => {
      try { const c = await fetchText(CERT); setCert(c); fs.writeFileSync(certFile, c); } catch { /* spróbujemy później */ }
      try { const next = await build(fetchText, true); engine = next; date = Date.now(); fs.writeFileSync(cache, next.serialize()); return true; } catch (e) { console.warn('Listy filtrów:', e.message); return false; }
    })().finally(() => { busy = null; });
    return busy;
  }
  const TYPES = { mainFrame: 'main_frame', subFrame: 'sub_frame', xhr: 'xhr', cspReport: 'csp_report', webSocket: 'websocket' };
  function request(d) {
    let source = d.referrer || '', top = '';
    try { const f = d.resourceType === 'subFrame' ? (d.frame && d.frame.parent) : d.frame; if (f && /^https?:/.test(f.url)) source = f.url; top = (d.frame && d.frame.top && d.frame.top.url) || ''; } catch { /* ramka już zniknęła */ }
    if (!top && d.webContents) { try { top = d.webContents.getURL(); } catch { /* zamknięta */ } }
    const r = Request.fromRawDetails({ requestId: String(d.id), url: d.url, sourceUrl: source || top, type: TYPES[d.resourceType] || d.resourceType || 'other' });
    if (r.type === 'other') r.guessTypeOfRequest();
    return { r, top: top || source };
  }
  function attach(ses) {
    const all = { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] };
    ses.webRequest.onBeforeRequest(all, (d, cb) => {
      if (d.resourceType === 'mainFrame' || !engine || !enabled()) return cb({});
      let res; try { const { r, top } = request(d); if (isOff(hostOf(top))) return cb({}); res = engine.match(r); } catch { return cb({}); }
      if (res.redirect) { onBlocked(d.webContentsId, d.url); return cb({ redirectURL: res.redirect.dataUrl }); }
      if (res.match) { onBlocked(d.webContentsId, d.url); return cb({ cancel: true }); }
      cb({});
    });
    ses.webRequest.onHeadersReceived(all, (d, cb) => {
      if (!engine || !enabled() || (d.resourceType !== 'mainFrame' && d.resourceType !== 'subFrame')) return cb({});
      try {
        const { r } = request(d); if (isOff(hostOf(d.url))) return cb({});
        const csp = engine.getCSPDirectives(r); if (!csp) return cb({});
        // osobny nagłówek tylko zaostrza zasady strony, nigdy ich nie łączy ani nie osłabia
        const h = { ...d.responseHeaders }, k = Object.keys(h).find((x) => x.toLowerCase() === 'content-security-policy') || 'content-security-policy';
        h[k] = [].concat(h[k] || [], csp); cb({ responseHeaders: h });
      } catch { cb({}); }
    });
  }
  /* reguły kosmetyczne: ukrywanie pustych miejsc po reklamach i skrypty (np. YouTube) */
  function cosmetics(url, dom) {
    if (!engine || !enabled() || !/^https?:/.test(url) || isOff(hostOf(url))) return null;
    const p = domainOf(url), first = !dom, list = (x) => (Array.isArray(x) ? x.filter((v) => typeof v === 'string' && v.length < 2000).slice(0, 5000) : []);
    const r = engine.getCosmeticsFilters({ url, hostname: p.hostname || '', domain: p.domain || '', classes: first ? undefined : list(dom.classes), hrefs: first ? undefined : list(dom.hrefs), ids: first ? undefined : list(dom.ids), getBaseRules: first, getInjectionRules: first, getExtendedRules: false, getRulesFromHostname: first, getRulesFromDOM: !first });
    return r.active === false ? null : { styles: r.styles || '', scripts: r.scripts || [] };
  }
  function phishing(url) { let h = hostOf(url).toLowerCase(); while (h.includes('.')) { if (cert.has(h)) return true; h = h.slice(h.indexOf('.') + 1); } return false; }
  load();
  return { attach, cosmetics, phishing, refresh, date: () => date, certSize: () => cert.size };
}
module.exports = { create, build, usable };
