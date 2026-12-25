'use strict';
// Skróty na stronie startowej i jej tło: wspólne dla komputera i telefonu.
const A = require('./address'), MAX = 12, WALLS = ['', 'swit', 'morze', 'las', 'zachod', 'noc', 'own'];
const find = (list, u) => list.findIndex((x) => x.url === u);
/* Dodaje skrót albo zmienia ten o adresie old. Wynik: '' gdy się udało, 'url' gdy to nie adres strony, 'max' gdy jest ich już za dużo. */
function put(list, old, v) {
  const typed = String((v && v.url) || '').trim(), r = A.parse(typed, 'google'); if (!r || !A.web(r.url) || (!/^https?:/i.test(typed) && r.url.startsWith(A.search('', 'google')))) return 'url';
  const x = { url: r.url.slice(0, 2000), title: String((v && v.title) || '').trim().slice(0, 40) || A.host(r.url) }, i = old ? find(list, old) : -1, same = find(list, x.url);
  if (same >= 0 && same !== i) { list[same].title = x.title; if (i >= 0) list.splice(i, 1); return ''; }
  if (i >= 0) list[i] = x; else if (list.length >= MAX) return 'max'; else list.push(x); return '';
}
const remove = (list, u) => { const i = find(list, u); if (i >= 0) list.splice(i, 1); };
const left = (list, u) => { const i = find(list, u); if (i > 0) list.splice(i - 1, 0, list.splice(i, 1)[0]); };
const short = (title, u) => { const s = String(title || '').split(/\s[-–—|·:]\s|: /).map((x) => x.trim()).filter(Boolean).sort((a, b) => a.length - b.length)[0] || ''; return s && s.length <= 18 ? s : A.host(u); }; // krótka nazwa z tytułu strony
const picture = (s) => typeof s === 'string' && s.length < 4e6 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
module.exports = { MAX, WALLS, put, remove, left, short, picture };
