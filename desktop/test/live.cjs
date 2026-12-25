'use strict';
// Próba na prawdziwych stronach (tylko w CI, wynik informacyjny): logowanie Google, listy filtrów, blokada na polskich portalach.
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
process.env.PAKER_TEST_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'paker-live-')); process.env.PAKER_TEST_OFFLINE = '1'; const { app } = require('electron'), sleep = (n) => new Promise((r) => setTimeout(r, n));
const M = require('../main.js'); setTimeout(() => app.exit(1), 400000);
app.whenReady().then(async () => {
  await sleep(2500); const w = [...M.wins][0], t = w.active; console.log('LISTY', await M.shield().refresh(true), 'OSZUSTWA', await M.refreshGuard(true), M.sizes());
  for (const [n, u] of [['quad9', 'https://on.quad9.net/'], ['facebook', 'facebook.com'], ['messenger', 'messenger.com'], ['google-logowanie', 'https://accounts.google.com/'], ['onet', 'onet.pl'], ['wp', 'wp.pl'], ['youtube', 'youtube.com'], ['yt-film', 'https://www.youtube.com/watch?v=kJQP7kiw5Fk'], ['adblock-tester', 'https://adblock-tester.com/'], ['cda', 'cda.pl'], ['allegro', 'allegro.pl'], ['szukanie', 'psy i koty'], ['allegro-bez-blokady', 'https://allegro.pl/']]) {
    t.log = []; if (/bez-blokady/.test(n)) M.cfg.off.push('allegro.pl'); t.go(u); await sleep(/yt-film|tester/.test(n) ? 25000 : 11000); let txt = ''; try { txt = await t.wc.executeJavaScript('document.body.innerText.replace(/\\s+/g," ").slice(0,'+(n==='adblock-tester'?700:220)+')'); } catch { /* błąd strony */ }
    if (n === 'yt-film') try { console.log('FILM', await t.wc.executeJavaScript('(()=>{const v=document.querySelector("video"),p=document.querySelector(".html5-video-player"),r=window.ytInitialPlayerResponse||{};return JSON.stringify({czas:v&&v.currentTime,dlugosc:v&&v.duration,gra:v&&!v.paused,reklama:!!(p&&p.classList.contains("ad-showing")),adPlacements:!!r.adPlacements,status:r.playabilityStatus&&r.playabilityStatus.status})})()')); } catch (e) { console.log('FILM', e.message); }
    console.log('PROBA', n, '| zablokowane:', t.blocked, '| tytuł:', t.title, '| adres:', t.url.slice(0, 90), '| błąd:', t.error && (t.error.why || t.error.code), '|', txt); console.log('  URL', n, (t.log || []).slice(0, 8).map((x) => x.slice(0, 90)).join('  ')); try { execFileSync('import', ['-window', 'root', path.join(process.env.SHOTS, 'live-' + n + '.png')]); } catch { /* bez obrazu */ }
  }
  await M.pw.create('proba-proba'); const e = M.pw.put({ url: 'https://x.pl', user: 'x', pass: 'password' }), g = M.pw.put({ url: 'https://y.pl', user: 'y', pass: require('../lib/passwords').generate() }), c = await M.pw.check(M.fetchText); console.log('LISTY wycieki', c.failed === 0 && c.marks[e.id].includes('leaked') && !c.marks[g.id]);
  app.exit(0);
});
