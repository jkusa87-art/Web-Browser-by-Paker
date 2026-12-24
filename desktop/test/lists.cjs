'use strict';
// Listy ostrzeżeń nie mogą zatrzymywać znanych, prawdziwych stron.
const F = require('../lib/family'), L = require('../lib/lists'), G = require('../lib/guard');
const GOOD = 'onet.pl wp.pl interia.pl gazeta.pl allegro.pl allegrolokalnie.pl olx.pl vinted.pl ceneo.pl inpost.pl dhl.com dpd.com.pl poczta-polska.pl ipko.pl pkobp.pl mbank.pl ing.pl santander.pl pekao24.pl bankmillennium.pl aliorbank.pl bnpparibas.pl velobank.pl gov.pl zus.pl orlen.pl pge.pl tauron.pl facebook.com instagram.com messenger.com x.com youtube.com google.com google.pl gmail.com microsoft.com live.com office.com netflix.com spotify.com paypal.com revolut.com cda.pl filmweb.pl tvp.pl tvn24.pl player.pl empik.com mediaexpert.pl euro.com.pl x-kom.pl morele.net zalando.pl lidl.pl biedronka.pl aldi.pl ikea.com booking.com airbnb.com wikipedia.org github.com githubusercontent.com pakersoft.com chatgpt.com reddit.com discord.com twitch.tv steampowered.com librus.pl vulcan.net.pl przelewy24.pl payu.com blik.com pyszne.pl otomoto.pl otodom.pl pracuj.pl'.split(' ');
(async () => {
  const get = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(90000) }); if (!r.ok) throw new Error(u + ' HTTP ' + r.status); return F.parse(await r.text()); }; let bad = 0;
  for (const u of [...(process.env.NO_CERT ? [] : [L.CERT]), ...L.THREATS, ...F.LISTS]) { const s = new Set(await get(u)), hit = GOOD.filter((d) => F.has(s, d)); console.log(String(s.size).padStart(7), u.slice(-60), hit.join(' ')); bad += hit.length; }
  const wrong = GOOD.filter((d) => { const a = G.address('https://www.' + d + '/'); return a && !a.official; }); console.log('Udające marki:', wrong.join(' ') || 'brak'); if (bad || wrong.length) process.exitCode = 1;
})();
