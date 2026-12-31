'use strict';
/* Reklamy w serwisach społecznościowych: wpisy zbudowane tak, jak robią to serwisy (grudzień 2026). Każdy element z id „r-…” to reklama, „z-…” zwykły wpis. electron test/social.cjs */
const { app, BrowserWindow } = require('electron'), fs = require('fs'), path = require('path'), assert = require('assert/strict'), http = require('http');
const L = (f) => fs.readFileSync(path.join(__dirname, '../lib', f), 'utf8').trim(), G = require('../lib/guard'), S = require('../lib/oszustwa');
const css = '<style>body{font:15px sans-serif;margin:0;width:600px}.w{padding:10px;border-bottom:1px solid #aaa}.t{height:160px}</style>', fill = '<div class=t>Zdjęcie i dłuższy opis tego wpisu</div>', name = (n) => `<h4><a href="/p">${n}</a></h4>`;
const mix = (w) => { const o = [...w].map((c, i) => [c, i]).sort((a, b) => (a[1] * 7) % w.length - (b[1] * 7) % w.length); return `<span style="display:flex">${o.map(([c, i]) => `<span style="order:${i}">${c}</span><span style="position:absolute;top:-999px">x</span>`).join('')}</span>`; };
const fake = [...'Sponsorowane'].map((c) => `<span style="position:absolute;top:-3em">${c}</span>`).join('');
const PAGES = {
  'www.facebook.com': `<div role=main><div role=feed>
    <div class=w id=z-zwykly>${name('Anna Kowalska')}<span>2 godz.</span><div data-ad-rendering-role=story_message><span>Sponsorowane</span> posty to plaga</div>${fill}</div>
    <div class=w id=r-tekst>${name('Sklep')}<a href="#"><span>Sponsorowane</span></a><span> · </span>${fill}</div>
    <div class=w id=r-platne>${name('Komitet')}<span>Sponsorowane · Opłacone przez Komitet</span>${fill}</div>
    <div class=w id=r-litery>${name('Sklep 2')}<a href="?x">${mix('Sponsorowane')}</a>${fill}</div>
    <div class=w id=r-obrazek>${name('Sklep 3')}<a href="?x"><svg width=90 height=16><use href="#a1"></use></svg></a>${fill}</div>
    <div class=w id=r-podpis>${name('Sklep 4')}<a href="?x" aria-labelledby=lab1>${mix('swporeoan')}</a>${fill}</div>
    <div class=w id=r-link>${name('Sklep 5')}<a href="/ads/about/?x=1">i</a>${fill}</div>
    <div class=w id=z-obrazek>${name('Grupa rowerowa')}<a href="/groups/1"><svg width=90 height=16><use href="#t1"></use></svg></a>${fill}</div>
    <div class=w id=z-podstep>${name('Jan Nowak')}<span style="position:relative;display:inline-block;overflow:hidden;height:20px">${fake}<span>3</span><span> dni</span></span>${fill}</div>
    <div class=w id=z-nazwa>${name('Reklama')}<span>5 min</span>${fill}</div>
    <div class=w id=z-tresc>${name('Ola')}<span>1 dz.</span><p style="margin-top:240px"><span>Reklama</span></p></div>
    <div class=w id=r-pozna>${name('Sklep 6')}<a href="?x" id=pozna><i>·</i></a>${fill}</div>
    <div class=w id=s-oszustwo>${name('Ktoś')}<p>Platforma Orlen Invest! Zarabiaj od 9000 zł miesięcznie, minimalna wpłata 1000 zł. Zostaw numer telefonu, konsultant zadzwoni.</p></div>
    <div class=w id=r-oszustwo>${name('Inwestycje')}<span>Sponsorowane</span><p>Platforma Orlen Invest! Zarabiaj od 9000 zł miesięcznie, minimalna wpłata 1000 zł. Zostaw numer telefonu, konsultant zadzwoni.</p></div>
    </div></div><div role=complementary><div><div><div id=r-kolumna><h3><span>Sponsorowane</span></h3><div><a target=_blank href="https://l.facebook.com/l.php">Buty</a></div></div><div id=z-kontakty><h3>Kontakty</h3><div>Anna, Jan</div></div></div></div></div>
    <span id=lab1 style="display:none">Sponsorowane</span><div style="position:absolute;width:0;height:0;overflow:hidden"><svg id=a1><use href="#a2"></use></svg><svg id=a2><use href="#a3"></use></svg><svg><text id=a3>Sponsorowane</text></svg><svg><text id=t1>12 grudnia</text></svg></div>
    <script>setTimeout(()=>{pozna.innerHTML='<span>Sponsorowane</span>'},1500)</script>`,
  'm.facebook.com': `<div data-mcomponent=MScreen><div data-type=vscroller>
    <div class=w id=r-m1 data-tracking-duration-id=1><div data-mcomponent=TextArea><div class=native-text><span role=link>Sklep</span></div></div><div data-mcomponent=TextArea><div class=native-text>Sponsorowane\u{F078B}\u{F1677}</div></div></div><div id=r-m1b data-tracking-duration-id=1>${fill}</div><div id=r-m1c data-tracking-duration-id=1>Lubię to</div>
    <div class=w id=z-m2 data-tracking-duration-id=2><div data-mcomponent=TextArea><div class=native-text><span role=link>Reklama</span></div></div><div data-mcomponent=TextArea><div class=native-text>1 dz.\u{F078B}</div></div></div><div id=z-m2b data-tracking-duration-id=2>${fill}</div>
    <div class=w id=r-m3 data-tracking-duration-id=3><div><span role=link>Film</span></div></div><div id=r-m3b data-tracking-duration-id=3><div data-video-tracking='{"adid":"1","is_sponsored":1}'>${fill}</div></div>
    <div class=w id=z-m4 data-tracking-duration-id=4><div data-video-tracking='{"qid":"1"}'>${fill}</div></div></div></div>
    <div data-type=vscroller><div class="vertically-snappable" id=r-rolka style="height:500px"><div style="height:450px">film</div><span>Reklama</span></div><div class="vertically-snappable" id=z-rolka style="height:500px"><div style="height:450px">film</div><span>Reklama dźwignią handlu</span></div></div>`,
  'www.instagram.com': `<main><article class=w id=r-i1><header><a href="/sklep/">sklep</a><span>Sponsorowane</span></header>${fill}</article><article class=w id=r-i2><a href="/x/">x</a><a href="https://www.facebook.com/ads/ig_redirect/?d=1">Kup teraz</a>${fill}</article><article class=w id=z-i3><header><a href="/ad/"><span>ad</span></a><span>3 dni</span></header>${fill}</article></main>`,
  'www.threads.com': `<div class=w id=r-t1 data-pressable-container=true><a href="/@s">s</a><span>Sponsorowane</span>${fill}</div><div class=w id=z-t2 data-pressable-container=true><a href="/@a"><span>Reklama</span></a><span>2 d</span>${fill}</div>`,
  'x.com': `<main><section><div class=w id=r-x1 data-testid=cellInnerDiv><article><div data-testid="User-Name">Sklep</div><span>Reklama</span><div data-testid=tweetText>Kup</div>${fill}</article></div><div class=w id=z-x2 data-testid=cellInnerDiv><article><div data-testid="User-Name"><span>Ad</span></div><div data-testid=tweetText><span>Reklama</span></div>${fill}</article></div></section></main>`,
  'www.linkedin.com': `<main><div class="feed-shared-update-v2 w" id=r-l1><a href="/company/x"><span>Firma</span></a><span>Treść promowana</span>${fill}</div><div class="feed-shared-update-v2 w" id=z-l2><span>Jan</span><span>Promowanie marki</span>${fill}</div><div class=w role=listitem id=r-l3><div componentkey="abc-urn:li:sponsoredContentV2:1">${fill}</div></div></main>`,
  'www.reddit.com': `<main><shreddit-ad-post class=w id=r-r1 style="display:block">${fill}</shreddit-ad-post><article class=w id=z-r2>Reklama${fill}</article></main>`,
};
app.whenReady().then(async () => { try {
  const srv = http.createServer((q, s) => { s.setHeader('content-type', 'text/html; charset=utf-8'); s.end('<!doctype html><title>x</title>' + css + (PAGES[q.url.slice(1)] || '')); }).listen(0, '127.0.0.1'); await new Promise((r) => srv.once('listening', r));
  const w = new BrowserWindow({ show: true, width: 900, height: 900 });
  for (const bar of [false, true]) for (const host of Object.keys(PAGES)) {
    await w.loadURL(`http://127.0.0.1:${srv.address().port}/${host}`); const cfg = { host: host.replace(/^www\./, ''), chat: false, wide: true, good: [], kinds: S.pack('pl'), ads: true, bar, test: true, text: { ad: 'Reklama ukryta', scam: 'Oszustwo' }, ...G.social };
    await w.webContents.executeJavaScriptInIsolatedWorld(1207, [{ code: `${L('oszustwa.js')}\n;${L('social.js')}(${JSON.stringify(cfg)})` }]); await new Promise((r) => setTimeout(r, host === 'www.facebook.com' ? 4200 : 900));
    const got = await w.webContents.executeJavaScript(`[...document.querySelectorAll('[id^="r-"],[id^="z-"],[id^="s-"]')].map((e)=>[e.id,(e.closest('[data-paker]')||e).getAttribute('data-paker'),e.getBoundingClientRect().height])`);
    if (process.env.SHOTS) fs.writeFileSync(path.join(process.env.SHOTS, `social-${host}-${bar ? 'pasek' : 'znika'}.png`), (await w.webContents.capturePage()).toPNG());
    assert.ok(got.length > 1, host + ': pusta strona'); for (const [id, v, h] of got) { const want = id[0] === 'z' ? null : id[0] === 's' || (bar && id === 'r-oszustwo') ? 'scam' : bar ? 'ad' : 'gone'; assert.equal(v, want, `${host} ${id} (${bar ? 'pasek' : 'znika'})`); if (want === 'gone') assert.equal(h, 0, id + ' zajmuje miejsce'); if (!want) assert.ok(h > 0, id); }
    console.log('OK', host, bar ? 'z paskiem' : 'całkiem niewidoczne', got.length);
  }
  app.exit(0);
} catch (e) { console.error(e); app.exit(1); } });
