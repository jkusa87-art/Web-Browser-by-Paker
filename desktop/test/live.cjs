'use strict';
// Próba na prawdziwych stronach (tylko w CI, wynik informacyjny): logowanie Google, listy filtrów, blokada na polskich portalach.
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
process.env.PAKER_TEST_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'paker-live-')); process.env.PAKER_TEST_OFFLINE = '1'; const { app } = require('electron'), sleep = (n) => new Promise((r) => setTimeout(r, n));
const M = require('../main.js'); setTimeout(() => app.exit(1), 280000);
app.whenReady().then(async () => {
  await sleep(2500); const w = [...M.wins][0], t = w.active; console.log('LISTY', await M.shield().refresh(true), 'CERT', M.shield().certSize());
  for (const [n, u] of [['google-logowanie', 'https://accounts.google.com/'], ['onet', 'onet.pl'], ['wp', 'wp.pl'], ['youtube', 'youtube.com'], ['cda', 'cda.pl'], ['allegro', 'allegro.pl'], ['szukanie', 'psy i koty'], ['allegro-bez-blokady', 'https://allegro.pl/']]) {
    t.log = []; if (/bez-blokady/.test(n)) M.cfg.off.push('allegro.pl'); t.go(u); await sleep(12000); let txt = ''; try { txt = await t.wc.executeJavaScript('document.body.innerText.replace(/\\s+/g," ").slice(0,220)'); } catch { /* błąd strony */ }
    console.log('PROBA', n, '| zablokowane:', t.blocked, '| tytuł:', t.title, '| adres:', t.url.slice(0, 90), '| błąd:', t.error && t.error.code, '|', txt); console.log('  URL', n, (t.log || []).slice(0, 8).map((x) => x.slice(0, 90)).join('  ')); try { execFileSync('import', ['-window', 'root', path.join(process.env.SHOTS, 'live-' + n + '.png')]); } catch { /* bez obrazu */ }
  }
  app.exit(0);
});
