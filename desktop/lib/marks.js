'use strict';
// Zakładki i historia z innych przeglądarek: plik HTML i łączenie list. Wspólne dla komputera i telefonu.
const web = (u) => typeof u === 'string' && u.length <= 2000 && /^https?:\/\/[^/]/i.test(u);
const plain = (s) => String(s || '').replace(/<[^>]*>/g, '').replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|amp|lt|gt|quot|apos|nbsp);/gi, (m, e) => { e = e.toLowerCase(); if (e[0] === '#') { const c = e[1] === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ''; } return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[e]; }).replace(/\s+/g, ' ').trim();
/* plik zakładek, jaki zapisuje każda przeglądarka: <H3>folder</H3> <DL> <A HREF="…" ADD_DATE="…">tytuł</A> </DL> */
function parse(text) {
  if (!/<a\s[^>]*href=/i.test(text)) throw new Error('format');
  const out = [], path = []; let next = '', m; const re = /<h3([^>]*)>([^<]*)<\/h3>|<(\/?)dl\b|<a\s([^>]*)>([\s\S]*?)<\/a>/gi;
  while ((m = re.exec(text)) && out.length < 50000) {
    if (m[2] !== undefined) next = /toolbar_folder/i.test(m[1]) ? '' : plain(m[2]);
    else if (m[4] !== undefined) { const u = plain((/href\s*=\s*"([^"]*)"/i.exec(m[4]) || [])[1]), t = +(/add_date\s*=\s*"(\d+)/i.exec(m[4]) || [])[1] || 0; if (web(u)) out.push({ url: u, title: plain(m[5]), t: t * 1000, f: path[path.length - 1] || '' }); }
    else if (m[3]) path.pop(); else { path.push(next); next = ''; }
  }
  return out;
}
const key = (u) => u.replace(/^https?:\/\/(www\.)?/i, '').replace(/[#/]+$/, '');
function addMarks(list, items) { const seen = new Set(list.map((x) => key(x.url))); let n = 0; for (const x of items) { if (!web(x.url) || seen.has(key(x.url)) || list.length >= 20000) continue; seen.add(key(x.url)); const e = { url: x.url, title: String(x.title || '').slice(0, 500) || key(x.url).split('/')[0], t: x.t || 0 }; if (x.f) e.f = String(x.f).slice(0, 100); list.push(e); n++; } return n; }
function addHistory(list, items, max, now = Date.now()) { const seen = new Set(list.map((x) => x.url + '\n' + Math.round(x.t / 6e4))); let n = 0; for (const x of items) { const t = Math.round(+x.t); if (!web(x.url) || !(t > 0) || t > now || seen.has(x.url + '\n' + Math.round(t / 6e4))) continue; seen.add(x.url + '\n' + Math.round(t / 6e4)); list.push({ url: x.url, title: String(x.title || '').slice(0, 500), t }); n++; } list.sort((a, b) => b.t - a.t); const cut = Math.max(0, list.length - max); list.length -= cut; return Math.max(0, n - cut); }
/* foldery obok siebie, najpierw zakładki bez folderu */
const grouped = (list) => { const g = new Map([['', []]]); for (const x of list) { const f = x.f || ''; if (!g.has(f)) g.set(f, []); g.get(f).push(x); } return [...g.values()].flat(); };
module.exports = { parse, addMarks, addHistory, grouped, web };
