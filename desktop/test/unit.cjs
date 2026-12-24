'use strict';
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const A = require('../lib/address'), I = require('../ui/i18n');
const url = (s) => A.parse(s, 'google').url;
assert.equal(url('onet.pl'), 'https://onet.pl/'); assert.equal(A.parse('onet.pl').upgraded, true); assert.equal(url('http://onet.pl'), 'http://onet.pl/');
assert.equal(url('localhost:3000/a'), 'http://localhost:3000/a'); assert.equal(url('192.168.1.1'), 'http://192.168.1.1/'); assert.equal(url('żółw.pl/x?y=1'), new URL('https://żółw.pl/x?y=1').href);
for (const q of ['pogoda warszawa', 'co to jest .net', 'jan@wp.pl', 'javascript:alert(1)', '3.14', 'data:text/html,x', '? onet.pl']) assert.match(url(q), /^https:\/\/www\.google\.com\/search\?q=/, q);
assert.equal(url('? onet.pl'), 'https://www.google.com/search?q=onet.pl'); assert.equal(A.parse('kot', 'duckduckgo').url, 'https://duckduckgo.com/?q=kot'); assert.equal(A.parse('kot', '__proto__').url, 'https://www.google.com/search?q=kot'); assert.equal(A.parse('  '), null);
// tłumaczenia: każdy tekst użyty w kodzie jest w słowniku, w komplecie 14 języków i z tymi samymi zmiennymi
assert.deepEqual(I.broken, []); assert.equal(Object.keys(I.APP).length, 14);
for (const [k, v] of Object.entries(I.D)) for (const s of v) { assert.ok(s.trim(), k); assert.deepEqual((s.match(/\{\w\}/g) || []).sort(), (k.match(/\{\w\}/g) || []).sort(), k + ' -> ' + s); }
const src = ['main.js', 'ui/app.js', 'ui/settings.js'].map((f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n'), used = new Set();
for (const m of src.matchAll(/\bT\('((?:[^'\\]|\\.)+)'/g)) used.add(m[1]);
for (const m of src.matchAll(/\bT\([^'()]*\? '([^']+)' : '([^']+)'\)/g)) { used.add(m[1]); used.add(m[2]); }
for (const k of used) assert.ok(I.D[k], 'brak tłumaczenia: ' + k);
assert.ok(used.size > 80, String(used.size)); console.log('Testy jednostkowe: OK,', used.size, 'tekstów');

const L = require('../lib/lists'), S = require('../lib/shield');
assert.equal(L.prepare('a\n!#if env_firefox\nb\n!#else\nc\n!#endif\n!#if (env_chromium && !env_mobile)\nd\n!#if cap_html_filtering\ne\n!#endif\n!#endif\n! uwaga\nf'), 'a\nc\nd\nf');
assert.equal(S.clean('https://a.pl/x?id=1&fbclid=abc&b=%20#y?gclid=1'), 'https://a.pl/x?id=1&b=%20#y?gclid=1'); assert.equal(S.clean('https://a.pl/?utm_source=x'), 'https://a.pl/'); assert.equal(S.clean('https://a.pl/?a=1&a=2'), 'https://a.pl/?a=1&a=2');
console.log('Listy i czyszczenie linków: OK');
