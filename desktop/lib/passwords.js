'use strict';
/* Menedżer haseł: jeden plik zaszyfrowany hasłem głównym (scrypt + AES-256-GCM, jak sejf logowania). Hasła opuszczają program tylko wtedy, gdy użytkownik je wypełni, skopiuje albo wyeksportuje. */
const crypto = require('crypto');
const LOCAL = /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|\[::1\])$/;
/* Klucz strony: host bez „www.” i port, jeśli nietypowy. Zwykły http tylko w sieci domowej (np. router). */
function site(u) { try { const x = new URL(u); if (x.protocol !== 'https:' && !(x.protocol === 'http:' && LOCAL.test(x.hostname))) return ''; return x.hostname.replace(/^www\./, '') + (x.port ? ':' + x.port : ''); } catch { return ''; } }
const related = (a, b) => a !== b && a.includes('.') && b.includes('.') && !/:\d+$/.test(a + b) && (a.endsWith('.' + b) || b.endsWith('.' + a));
const weak = (p) => p.length < 10 || new Set(p).size < 5 || /^\d+$/.test(p) || /^(password|qwerty|haslo|hasło|zaq12wsx|polska|admin|123)/i.test(p);
function generate(n = 20) { // bez znaków, które łatwo pomylić (l, I, 1, O, 0)
  const sets = ['abcdefghijkmnpqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789', '-_!@#%'], all = sets.join(''), out = sets.map((s) => s[crypto.randomInt(s.length)]);
  while (out.length < n) out.push(all[crypto.randomInt(all.length)]); for (let i = out.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [out[i], out[j]] = [out[j], out[i]]; } return out.join('');
}
function csv(text) {
  const s = text.replace(/^\ufeff/, ''), head = s.slice(0, (s + '\n').indexOf('\n')), d = (head.match(/;/g) || []).length > (head.match(/,/g) || []).length ? ';' : ','; const rows = []; let row = [], v = '', q = false;
  for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '"') { if (s[i + 1] === '"') { v += '"'; i++; } else q = false; } else v += c; } else if (c === '"' && !v) q = true; else if (c === d) { row.push(v); v = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(v); rows.push(row); row = []; v = ''; } else v += c; }
  if (v || row.length) { row.push(v); rows.push(row); } return rows.filter((r) => r.some(Boolean));
}
/* CSV z Chrome, Edge, Brave, Firefoksa, Bitwarden, KeePassXC, 1Password, Proton Pass i LastPass oraz JSON z Bitwarden. */
function parseImport(text) {
  if (/^\s*\{/.test(text)) { const j = JSON.parse(text); if (j.encrypted || !Array.isArray(j.items)) throw new Error('format'); return j.items.filter((x) => x && x.login && x.login.password).map((x) => ({ url: String(((x.login.uris || [])[0] || {}).uri || ''), user: String(x.login.username || ''), pass: String(x.login.password), title: String(x.name || '') })); }
  const rows = csv(text), h = (rows.shift() || []).map((x) => x.trim().toLowerCase()), col = (...n) => n.map((x) => h.indexOf(x)).filter((i) => i >= 0), u = col('url', 'login_uri', 'website', 'web site', 'urls'), l = col('username', 'login_username', 'user name', 'login', 'email'), p = col('password', 'login_password')[0], t = col('name', 'title')[0];
  if (p === undefined || (!u.length && t === undefined)) throw new Error('format'); const first = (r, list) => list.map((i) => r[i]).find(Boolean) || '';
  return rows.filter((r) => r[p]).map((r) => ({ url: first(r, u).split(/[,\n]/)[0].trim(), user: first(r, l), pass: r[p], title: (t !== undefined && r[t]) || '' }));
}
function create(file, now = Date.now) {
  const box = require('./vault')(file); let list = null;
  const save = () => box.save(list), locked = () => !list, need = () => { if (!list) throw new Error('zablokowane'); };
  const norm = (u) => { u = String(u || '').trim().slice(0, 2000); if (u && !/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u; try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.origin : ''; } catch { return ''; } };
  /* wpis: { id, url, site, user, pass, title, at } */
  function put({ url, user = '', pass, title = '' }, quiet) { need(); url = norm(url); const e = { id: crypto.randomUUID(), url, site: url ? new URL(url).host.replace(/^www\./, '') : '', user: String(user).slice(0, 500), pass: String(pass).slice(0, 2000), title: String(title).slice(0, 200), at: now() }; list.unshift(e); if (!quiet) save(); return e; }
  return {
    exists: box.exists, locked, lock: () => { list = null; box.lock(); },
    async open(pass) { const l = await box.open(pass); if (!Array.isArray(l)) return false; list = l; return true; },
    async create(pass) { await box.create(pass); list = list || []; save(); },
    match(u) { need(); const s = site(u); if (!s) return { exact: [], near: [] }; const ok = (e) => /^https:/.test(e.url) || /^http:/.test(u); return { exact: list.filter((e) => e.site === s && ok(e)), near: list.filter((e) => related(e.site, s) && ok(e)) }; },
    get: (id) => (list || []).find((e) => e.id === id), all: () => { need(); return list.slice(); }, put,
    edit(id, v) { need(); const e = list.find((x) => x.id === id); if (!e) return; if (v.url !== undefined) { e.url = norm(v.url); e.site = e.url ? new URL(e.url).host.replace(/^www\./, '') : ''; } if (v.user !== undefined) e.user = String(v.user).slice(0, 500); if (v.pass) e.pass = String(v.pass).slice(0, 2000); e.at = now(); save(); return e; },
    remove(id) { need(); list = list.filter((e) => e.id !== id); save(); },
    merge(items) { need(); let n = 0; const seen = new Set(list.map((e) => JSON.stringify([e.site, e.user, e.pass]))); for (const x of items.slice(0, 20000)) { const url = norm(x.url), k = JSON.stringify([url ? new URL(url).host.replace(/^www\./, '') : '', x.user, x.pass]); if (seen.has(k)) continue; seen.add(k); put({ ...x, title: x.title || (url ? '' : x.url) }, true); n++; } save(); return n; },
    csv: () => { need(); const q = (s) => '"' + String(s).replace(/"/g, '""') + '"'; return '\ufeff' + [['name', 'url', 'username', 'password'].join(','), ...list.map((e) => [e.title || e.site, e.url, e.user, e.pass].map(q).join(','))].join('\r\n') + '\r\n'; },
    /* Wycieki: do serwera trafia tylko 5 pierwszych znaków skrótu SHA-1, więc nie pozna on hasła (Have I Been Pwned, k-anonimowość). */
    async check(fetchText) {
      need(); const by = new Map(); for (const e of list) by.set(e.pass, [...(by.get(e.pass) || []), e.id]); const out = {}, mark = (ids, k) => ids.forEach((id) => { (out[id] = out[id] || []).push(k); }), jobs = [...by]; for (const [p, ids] of jobs) { if (weak(p)) mark(ids, 'weak'); if (ids.length > 1) mark(ids, 'reused'); }
      let failed = 0; await Promise.all(Array.from({ length: 6 }, async () => { for (let j; (j = jobs.pop()); ) { const h = crypto.createHash('sha1').update(j[0]).digest('hex').toUpperCase(); try { const t = await fetchText('https://api.pwnedpasswords.com/range/' + h.slice(0, 5)); if (new RegExp('^' + h.slice(5) + ':[1-9]', 'm').test(t)) mark(j[1], 'leaked'); } catch { failed++; } } })); return { marks: out, failed };
    },
  };
}
module.exports = { create, site, related, generate, weak, csv, parseImport };
