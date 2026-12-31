'use strict';
// Zakładki i historia z innych przeglądarek: plik HTML i łączenie list. Wspólne dla komputera i telefonu.
const web = (u) => typeof u === 'string' && u.length <= 2000 && /^https?:\/\/[^/]/i.test(u);
const plain = (s) => String(s || '').replace(/<[^>]*>/g, '').replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|amp|lt|gt|quot|apos|nbsp);/gi, (m, e) => { e = e.toLowerCase(); if (e[0] === '#') { const c = e[1] === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ''; } return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[e]; }).replace(/\s+/g, ' ').trim();
/* plik zakładek, jaki zapisuje każda przeglądarka: <H3>folder</H3> <DL> <A HREF="…" ADD_DATE="…">tytuł</A> </DL> */
function parse(text) {
  if (!/<a\s[^>]*href=/i.test(text)) throw new Error('format');
  const out = [], path = []; let next = {}, m; const re = /<h3([^>]*)>([^<]*)<\/h3>|<(\/?)dl\b|<a\s([^>]*)>([\s\S]*?)<\/a>/gi;
  while ((m = re.exec(text)) && out.length < 50000) {
    if (m[2] !== undefined) next = /toolbar_folder/i.test(m[1]) ? { bar: true } : { name: plain(m[2]) };
    else if (m[4] !== undefined) { const u = plain((/href\s*=\s*"([^"]*)"/i.exec(m[4]) || [])[1]), t = +(/add_date\s*=\s*"(\d+)/i.exec(m[4]) || [])[1] || 0; if (web(u)) out.push({ url: u, title: plain(m[5]), t: t * 1000, b: path.some((x) => x.bar), d: path.map((x) => x.name).filter(Boolean) }); }
    else if (m[3]) path.pop(); else { path.push(next); next = {}; }
  }
  return out;
}
const key = (u) => u.replace(/^https?:\/\/(www\.)?/i, '').replace(/[#/]+$/, '');
/* Miejsce zakładki: b = na pasku zakładek (inaczej „Inne zakładki”), d = nazwy folderów po kolei. Wpisy sprzed 0.22 mają najwyżej jeden folder „f”. Foldery istnieją tylko przez swoje zakładki, a kolejność to kolejność listy. */
const old = (x) => x.b === undefined, at = (x) => (old(x) ? { b: true, d: x.f ? [x.f] : [] } : { b: !!x.b, d: x.d || [] });
const names = (d) => (Array.isArray(d) ? d : []).map((n) => String(n || '').trim().slice(0, 100)).filter(Boolean).slice(0, 20), under = (x, to) => { const p = at(x); return p.b === !!to.b && to.d.every((n, i) => p.d[i] === n); };
function put(x, to) { const d = names(to.d); x.b = !!to.b; if (d.length) { x.d = d; x.f = d[d.length - 1]; } else { delete x.d; delete x.f; } return x; }
/* Dokłada zakładki z innej przeglądarki w tej samej kolejności i w tych samych folderach. Wpisy ze starszej wersji, które są też tam, trafiają na swoje miejsce. */
function addMarks(list, items) {
  const had = new Map(list.map((x) => [key(x.url), x])), moved = new Set(), seen = new Set(), out = []; let n = 0;
  for (const x of items) {
    if (!web(x.url) || list.length + n >= 20000) continue; const k = key(x.url), was = had.get(k), to = { b: x.b, d: names(x.d) }, id = k + '\n' + !!to.b + '\n' + to.d.join('\n'); if (seen.has(id) || (was && !moved.has(was) && !old(was))) continue; seen.add(id);
    if (was && !moved.has(was)) { moved.add(was); out.push([was, to]); continue; }
    out.push([{ url: x.url, title: String(x.title || '').slice(0, 500) || k.split('/')[0], t: x.t || 0 }, to]); n++;
  }
  const first = list.findIndex((x) => moved.has(x)), rest = list.filter((x) => !moved.has(x)), i = first < 0 ? rest.length : first; for (const [e, to] of out) put(e, to); rest.splice(i, 0, ...out.map((x) => x[0])); list.length = 0; for (const x of rest) list.push(x); return n;
}
/* zmiany robione w oknie; „i” to miejsce na liście, adres sprawdza, czy lista się w międzyczasie nie zmieniła */
const same = (list, i, url) => (list[i] && list[i].url === url ? i : list.findIndex((x) => x.url === url));
function remove(list, url, i) { const n = same(list, i, url); if (n >= 0) list.splice(n, 1); return n >= 0; }
function edit(list, i, url, v) { const n = same(list, i, url); let u = String((v && v.url) || '').trim(); if (n < 0) return false; if (!/^https?:/i.test(u)) u = 'https://' + u; try { u = new URL(u).href; } catch { return false; } if (!web(u)) return false; const x = list[n], p = at(x), to = { b: !!v.to.b, d: names(v.to.d) }; x.url = u; x.title = String(v.title || '').trim().slice(0, 500) || key(u); if (p.b !== to.b || p.d.join('\n') !== to.d.join('\n')) { list.splice(n, 1); list.push(put(x, to)); } return true; }
function folder(list, to, name) { // name = nowa nazwa, null = usuń z zawartością
  to = { b: !!to.b, d: names(to.d) }; if (!to.d.length) return 0; const inside = list.filter((x) => under(x, to)); if (name === null) { const s = new Set(inside), rest = list.filter((x) => !s.has(x)); list.length = 0; for (const x of rest) list.push(x); return inside.length; }
  const [n] = names([name]); if (!n) return 0; for (const x of inside) { const d = at(x).d.slice(); d[to.d.length - 1] = n; put(x, { b: to.b, d }); } return inside.length;
}
/* przeciąganie: what = { i, url } albo folder { b, d }; before = miejsce na liście, przed którym ma stanąć */
function move(list, what, to, before) {
  to = { b: !!to.b, d: names(to.d) }; const next = list[before]; let set;
  if (what.url) { const n = same(list, what.i, what.url); if (n < 0) return false; set = [list[n]]; if (next === set[0]) return false; put(set[0], to); }
  else { const w = { b: !!what.b, d: names(what.d) }, k = w.d.length; if (!k || (to.b === w.b && w.d.every((n, i) => to.d[i] === n))) return false; set = list.filter((x) => under(x, w)); if (set.includes(next)) return false; for (const x of set) put(x, { b: to.b, d: to.d.concat(at(x).d.slice(k - 1)) }); }
  const s = new Set(set), rest = list.filter((x) => !s.has(x)), i = next ? rest.indexOf(next) : -1; rest.splice(i < 0 ? rest.length : i, 0, ...set); list.length = 0; for (const x of rest) list.push(x); return true;
}
function addHistory(list, items, max, now = Date.now()) { const seen = new Set(list.map((x) => x.url + '\n' + Math.round(x.t / 6e4))); let n = 0; for (const x of items) { const t = Math.round(+x.t); if (!web(x.url) || !(t > 0) || t > now || seen.has(x.url + '\n' + Math.round(t / 6e4))) continue; seen.add(x.url + '\n' + Math.round(t / 6e4)); list.push({ url: x.url, title: String(x.title || '').slice(0, 500), t }); n++; } list.sort((a, b) => b.t - a.t); const cut = Math.max(0, list.length - max); list.length -= cut; return Math.max(0, n - cut); }
module.exports = { parse, addMarks, addHistory, web, key, old, at, put, remove, edit, folder, move };
