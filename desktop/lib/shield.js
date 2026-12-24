'use strict';
/* Blokada reklam na silniku adblock-rust – tym samym, którego używa Brave (moduł native/).
   Dwa zestawy: reklamy i śledzenie oraz okienka o plikach cookie. Licznik i wyłącznik działają osobno dla każdej strony. */
const fs = require('fs'), path = require('path');
const N = require('../native/shield.node'), L = require('./lists');
const hostOf = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
const BUNDLED = path.join(__dirname, 'filters');

class Engine {
  constructor(handle) { this.h = handle; }
  static build(lists) { return new Engine(N.build(lists.map((x) => x[0]), lists.map((x) => x[1]))); }
  static load(file) { return new Engine(N.load(fs.readFileSync(file))); }
  save() { return N.save(this.h); }
  use(json) { N.resources(this.h, json); return this; }
  check(url, source, type, method) { return JSON.parse(N.check(this.h, url, source, type, method || '')); }
  csp(url, source, type) { return N.csp(this.h, url, source, type, ''); }
  cosmetic(url) { return JSON.parse(N.cosmetic(this.h, url)); }
  generic(classes, ids, exceptions) { return JSON.parse(N.generic(this.h, JSON.stringify(classes), JSON.stringify(ids), JSON.stringify(exceptions))); }
}
/* Pobiera listy i składa oba silniki. get(url) -> tekst. */
async function build(once, local) {
  const get = async (u, n = 3) => { try { return await once(u); } catch (e) { if (n < 2) throw e; await new Promise((r) => setTimeout(r, 4000)); return get(u, n - 1); } }; // serwer list bywa zajęty
  const fetchAll = (list) => Promise.all(list.map(async ([url, must, perm]) => {
    try { const s = await get(url); if (s.length > 4e7 || /^\s*</.test(s)) throw new Error('zła lista ' + url); return [L.prepare(s), perm]; } catch (e) { if (must) throw e; return ['', 0]; }
  }));
  const [main, cookies, brave, ublock] = await Promise.all([fetchAll(local ? L.MAIN.concat(L.LOCAL) : L.MAIN), fetchAll(L.COOKIES), get(L.RESOURCES.brave), get(L.RESOURCES.ublock)]);
  const res = JSON.stringify(L.resources(JSON.parse(brave), JSON.parse(ublock)));
  const set = { main: Engine.build(main).use(res), cookies: Engine.build(cookies).use(res), res };
  require('./check-filters')(set.main);
  return set;
}
function saveSet(dir, set) { fs.mkdirSync(dir, { recursive: true }); for (const [n, d] of [['main.bin', set.main.save()], ['cookies.bin', set.cookies.save()], ['resources.json', set.res]]) { fs.writeFileSync(path.join(dir, n + '.tmp'), d); fs.renameSync(path.join(dir, n + '.tmp'), path.join(dir, n)); } }
function loadSet(dir) { const res = fs.readFileSync(path.join(dir, 'resources.json'), 'utf8'); return { main: Engine.load(path.join(dir, 'main.bin')).use(res), cookies: Engine.load(path.join(dir, 'cookies.bin')).use(res), res }; }

const TYPES = { mainFrame: 'document', subFrame: 'subdocument', stylesheet: 'stylesheet', script: 'script', image: 'image', font: 'font', object: 'object', xhr: 'xmlhttprequest', ping: 'ping', cspReport: 'csp_report', media: 'media', webSocket: 'websocket' };
/* Parametry, które służą tylko do rozpoznawania osoby klikającej link (zestaw jak w Brave). */
const TRACK = new Set('fbclid gclid gbraid wbraid gad_source msclkid mc_eid dclid yclid ysclid twclid ttclid igshid igsh _hsenc __hssc __hstc __hsfp hsCtaTracking oly_anon_id oly_enc_id rb_clickid s_cid vero_id wickedid mkt_tok _openstat epik li_fat_id srsltid ml_subscriber ml_subscriber_hash utm_source utm_medium utm_campaign utm_term utm_content utm_id'.split(' '));
function clean(u) { const i = u.indexOf('?'); if (i < 0) return u; const h = u.indexOf('#', i), q = u.slice(i + 1, h < 0 ? undefined : h).split('&'), k = q.filter((x) => !TRACK.has(x.split('=')[0])); return k.length === q.length ? u : u.slice(0, i) + (k.length ? '?' + k.join('&') : '') + (h < 0 ? '' : u.slice(h)); }
const css = (list) => list.map((s) => s + '{display:none!important}').join('\n');

function create({ dir, fetchText, isOff, onBlocked, enabled, cookies }) {
  const own = path.join(dir, 'filters'), certFile = path.join(dir, 'cert.txt');
  let set = null, date = 0, cert = new Set(), busy = null;
  const setCert = (s) => { const x = s.split(/\r?\n/).map((l) => l.trim().toLowerCase()).filter((l) => l && !/[\s#/]/.test(l)); if (x.length > 100) cert = new Set(x); return x.length > 100; };
  function load() {
    for (const d of [own, BUNDLED]) { try { set = loadSet(d); date = d === own ? fs.statSync(path.join(d, 'main.bin')).mtimeMs : 0; break; } catch { /* brak albo starszy format */ } }
    if (!set) set = { main: Engine.build([[fs.readFileSync(path.join(__dirname, 'adblock-baseline.txt'), 'utf8'), 0]]), cookies: Engine.build([['', 0]]) };
    try { setCert(fs.readFileSync(certFile, 'utf8')); } catch { /* jeszcze nie pobrana */ }
  }
  function refresh(force) {
    if (busy) return busy;
    if (!force && Date.now() - date < 12 * 3600e3) return Promise.resolve(true);
    busy = (async () => {
      try { const c = await fetchText(L.CERT); if (setCert(c)) fs.writeFileSync(certFile, c); } catch { /* spróbujemy później */ }
      try { const next = await build(fetchText, true); set = next; date = Date.now(); saveSet(own, next); return true; } catch (e) { console.warn('Listy filtrów:', String(e.message).slice(0, 300)); return false; }
    })().finally(() => { busy = null; });
    return busy;
  }
  function context(d) { // strona, do której należy żądanie, i strona w karcie
    let source = d.referrer || '', top = '';
    try { const f = d.resourceType === 'subFrame' ? (d.frame && d.frame.parent) : d.frame; if (f && /^https?:/.test(f.url)) source = f.url; top = (d.frame && d.frame.top && d.frame.top.url) || ''; } catch { /* ramka już zniknęła */ }
    if (!/^https?:/.test(top) && d.webContents) { try { top = d.webContents.getURL(); } catch { /* zamknięta */ } }
    return { source: source || top, top: top || source };
  }
  function attach(ses) {
    const all = { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] };
    ses.webRequest.onBeforeRequest(all, (d, cb) => {
      if (!enabled()) return cb({}); let r;
      try {
        if (d.resourceType === 'mainFrame') { // tylko czyszczenie linków z parametrów śledzących
          if (d.method !== 'GET' || isOff(hostOf(d.url))) return cb({}); r = set.main.check(d.url, d.url, 'document', d.method); const u = clean(r.url || d.url); return cb(u !== d.url ? { redirectURL: u } : {});
        }
        const { source, top } = context(d); if (isOff(hostOf(top))) return cb({}); const type = TYPES[d.resourceType] || 'other';
        r = set.main.check(d.url, source, type, d.method); if (!r.block && !r.exception && cookies()) { const c = set.cookies.check(d.url, source, type, d.method); if (c.block) r = c; }
      } catch { return cb({}); }
      if (r.block) { onBlocked(d.webContentsId, d.url); return cb(r.redirect ? { redirectURL: r.redirect } : { cancel: true }); }
      cb(r.url && r.url !== d.url && d.method === 'GET' ? { redirectURL: r.url } : {});
    });
    ses.webRequest.onBeforeSendHeaders({ urls: ['http://*/*', 'https://*/*'] }, (d, cb) => cb({ requestHeaders: enabled() ? { ...d.requestHeaders, 'Sec-GPC': '1' } : d.requestHeaders })); // „nie sprzedawaj moich danych”, tak jak w Brave
    ses.webRequest.onHeadersReceived(all, (d, cb) => {
      if (!enabled() || (d.resourceType !== 'mainFrame' && d.resourceType !== 'subFrame')) return cb({});
      try {
        const { source, top } = d.resourceType === 'mainFrame' ? { source: d.url, top: d.url } : context(d); if (isOff(hostOf(top))) return cb({});
        const csp = set.main.csp(d.url, source, TYPES[d.resourceType]); if (!csp) return cb({});
        const h = { ...d.responseHeaders }, k = Object.keys(h).find((x) => x.toLowerCase() === 'content-security-policy') || 'content-security-policy'; // osobny nagłówek tylko zaostrza zasady strony
        h[k] = [].concat(h[k] || [], csp); cb({ responseHeaders: h });
      } catch { cb({}); }
    });
  }
  /* Na początku wczytywania strony: style ukrywające reklamy i skrypty (np. dla YouTube). */
  function start(url, top) {
    if (!enabled() || !/^https?:/.test(url) || isOff(hostOf(top || url))) return null;
    const parts = [set.main.cosmetic(url)]; if (cookies()) parts.push(set.cookies.cosmetic(url));
    return { css: css(parts.flatMap((p) => p.hide_selectors)), script: parts.map((p) => p.injected_script).filter(Boolean).map((x) => '(function(){const scriptletGlobals={};\n' + x + '\n})();').join('\n'), procedural: parts.flatMap((p) => p.procedural_actions), hide: parts.map((p) => !p.generichide), skip: parts.map((p) => p.exceptions) };
  }
  function generic(url, top, dom) {
    if (!enabled() || !dom || !/^https?:/.test(url) || isOff(hostOf(top || url))) return '';
    const list = (x) => (Array.isArray(x) ? x.filter((v) => typeof v === 'string' && v.length < 1000).slice(0, 5000) : []), c = list(dom.classes), i = list(dom.ids); let out = [];
    const engines = [set.main, set.cookies]; for (let n = 0; n < (cookies() ? 2 : 1); n++) if (!dom.hide || dom.hide[n] !== false) out = out.concat(engines[n].generic(c, i, list(dom.skip && dom.skip[n])));
    return css(out);
  }
  function phishing(url) { let h = hostOf(url).toLowerCase(); while (h.includes('.')) { if (cert.has(h)) return true; h = h.slice(h.indexOf('.') + 1); } return false; }
  load();
  return { attach, start, generic, phishing, refresh, date: () => date, certSize: () => cert.size };
}
module.exports = { create, clean, build, saveSet, Engine, BUNDLED };
