'use strict';
/* Program Paker w osobnym oknie: skąd wziąć jego nazwę, adres i ikonę oraz jak zrobić skrót na pulpicie. Skrót uruchamia tę przeglądarkę z „--program=<id>”. */
const fs = require('fs'), path = require('path'), { HOME } = require('./programy');
const ARG = '--program=', ID = /^[\w-]{1,60}$/;
const argOf = (argv) => { const a = (argv || []).find((x) => typeof x === 'string' && x.startsWith(ARG)), id = a ? a.slice(ARG.length) : ''; return ID.test(id) ? id : ''; };
/* opis z interfejsu albo z dysku; przyjmujemy tylko programy z pakersoft.com */
function clean(p) {
  if (!p || typeof p !== 'object' || !ID.test(p.id) || typeof p.url !== 'string' || !p.url.startsWith(HOME) || !folder(p.url)) return null;
  return { id: p.id, url: p.url.slice(0, 500), name: String(p.name || p.id).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 60) || p.id, icon: typeof p.icon === 'string' && p.icon.startsWith(HOME) ? p.icon.slice(0, 500) : '' };
}
/* folder programu na stronie; tylko w nim okno może zostać, reszta otwiera się w przeglądarce, bo okno programu nie ma paska adresu */
function folder(u) { try { return new URL(u).pathname.split('/')[1] || ''; } catch { return ''; } }
function inside(url, u) { try { const a = new URL(url), b = new URL(u); return a.origin === b.origin && folder(url) === folder(u); } catch { return false; } }
let list = null;
function builtin(id, lang) {
  if (!list) try { const s = fs.readFileSync(path.join(__dirname, '../ui/programy-dane.js'), 'utf8'); list = JSON.parse(s.slice(s.indexOf('window.PROGRAMY=') + 16).trim().replace(/;$/, '')).apps; } catch { list = []; }
  const a = list.find((x) => x.id === id); return a ? clean({ id, url: a.u, name: a.n[lang] || a.n.en || a.n.pl, icon: a.i }) : null;
}
/* plik .ico z obrazków PNG: [[rozmiar, Buffer], …] */
function ico(pics) {
  const head = Buffer.alloc(6 + 16 * pics.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(pics.length, 4); let at = head.length;
  pics.forEach(([n, b], i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = n >= 256 ? 0 : n; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(b.length, o + 8); head.writeUInt32LE(at, o + 12); at += b.length; });
  return Buffer.concat([head, ...pics.map((x) => x[1])]);
}
const quote = (s) => '"' + String(s).replace(/(["\\$`])/g, '\\$1').replace(/\\/g, '\\\\').replace(/%/g, '%%') + '"';
const entry = (p, exe, icon) => `[Desktop Entry]\nType=Application\nName=${p.name.replace(/\\/g, '')}\nExec=${quote(exe)} ${ARG}${p.id}\n${icon ? 'Icon=' + icon + '\n' : ''}Terminal=false\nCategories=Utility;\n`;
/* wolna nazwa skrótu; nasz wcześniejszy skrót do tego samego programu zastępujemy, cudzego (np. zainstalowanego programu) nie ruszamy */
function place(dir, name, ext, mine) {
  const base = name.replace(/[\\/:*?"<>|]/g, ' ').replace(/[. ]+$/, '').trim() || 'Paker';
  for (let n = 1; n < 100; n++) { const f = path.join(dir, base + (n > 1 ? ` (${n})` : '') + ext); if (!fs.existsSync(f) || mine(f)) return f; } throw new Error('brak wolnej nazwy');
}
module.exports = { ARG, argOf, clean, inside, builtin, ico, entry, place };
