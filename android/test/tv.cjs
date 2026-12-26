'use strict';
// Telewizor: górny pasek adresu z klawiaturą liter. Litery zostają w polu mimo podpowiedzi, a Wstecz zamyka tylko klawiaturę.
const { chromium } = require(process.env.PW || 'playwright'), path = require('path'), assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--allow-file-access-from-files'] }), p = await (await b.newContext({ viewport: { width: 960, height: 540 }, locale: 'pl-PL', userAgent: 'Mozilla/5.0 (Linux; Android 11; TV Box) Chrome/120.0' })).newPage(), errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => { const L = (window.LOG = []), st = {}; let n = 0; window.PakerNative = new Proxy({ load: (k) => st[k] || '', save: (k, v) => { st[k] = v; }, info: () => '{"version":"1.0.0","tv":true}', memory: () => '{"low":false,"total":8e9}', pwExists: () => false, bioReady: () => false, create: () => { L.push(['create', ++n]); return n; } }, { get: (o, k) => o[k] || ((...a) => { L.push([k, ...a]); return ''; }) }); });
  await p.goto('file://' + path.join(__dirname, '../app/src/main/assets/ui/index.html')); await p.waitForSelector('.home .logo'); await p.evaluate(() => PakerEvent('ext', { type: 'ready', base: 'moz-extension://x/' }));
  const sel = () => p.evaluate(() => document.querySelector('[data-klawiatura=okno]').shadowRoot.querySelector('.f').getAttribute('data-k')), on = () => p.evaluate(() => PakerKlawiatura.active);
  const key = async (k) => { for (let i = 0; i < 40; i++) { if ((await sel()) === k) return p.keyboard.press('Enter'); await p.keyboard.press(await p.evaluate((x) => { const r = document.querySelector('[data-klawiatura=okno]').shadowRoot, a = r.querySelector('.f').getBoundingClientRect(), q = [...r.querySelectorAll('button')].find((y) => y.getAttribute('data-k') === x).getBoundingClientRect(), dy = q.top + q.bottom - a.top - a.bottom; return Math.abs(dy) > 16 ? (dy > 0 ? 'ArrowDown' : 'ArrowUp') : q.left > a.left ? 'ArrowRight' : 'ArrowLeft'; }, k)); } throw new Error('klawisz ' + k); };
  await p.click('#url'); assert.ok(await on()); assert.deepEqual(await p.evaluate(() => LOG.filter((l) => l[0] === 'keys')), [['keys', true]]);
  await key('cw'); await p.waitForTimeout(400); assert.equal(await p.inputValue('#url'), 'w'); assert.ok(await p.evaluate(() => !document.querySelector('#sugg').hidden && document.activeElement.id === 'url')); // podpowiedzi są, a pole nie traci zaznaczenia
  assert.equal(await p.evaluate(() => LOG.filter((l) => l[0] === 'focusUi').length), 0);
  await key('cp'); await key('set'); await key('c.'); await key('set'); await key('set'); await key('cp'); await key('cl'); assert.equal(await p.inputValue('#url'), 'wp.pl'); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/tv-adres.png' });
  await p.evaluate(() => PakerEvent('back')); assert.equal(await on(), false); assert.equal(await p.inputValue('#url'), 'wp.pl'); await p.click('#url'); await key('go'); await p.waitForTimeout(300); assert.equal(await on(), false);
  assert.ok((await p.evaluate(() => LOG.filter((l) => l[0] === 'open').map((l) => l[2]))).some((u) => /^https:\/\/wp\.pl/.test(u))); assert.deepEqual(errors, []);
  console.log('Telewizor, pasek adresu: OK'); await b.close();
})().catch((e) => { console.error('BŁĄD', e); process.exit(1); });
