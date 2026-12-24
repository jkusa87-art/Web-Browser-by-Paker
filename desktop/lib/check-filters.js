'use strict';
// Listy mają blokować reklamy, a nie zwykłe strony: gdy próbka się nie zgadza, wydanie się nie zbuduje,
// a zainstalowany program zostaje przy poprzednich listach.
const assert = require('node:assert/strict');
module.exports = (engine) => {
  const hit = (url, source, type) => engine.check(url, source, type, 'GET').block;
  const good = [
    ['https://accounts.google.com/ServiceLogin?service=youtube&uilel=3&passive=true&continue=https%3A%2F%2Fwww.youtube.com%2Fsignin%3Faction_handle_signin%3Dtrue%26app%3Ddesktop%26hl%3Dpl%26next%3D%252Fsignin_passive%26feature%3Dpassive&hl=pl', 'https://www.youtube.com/', 'subdocument'],
    ['https://konto.wp.pl/onetap/services-iframe/v1?clientId=wp-backend&origin=https://www.wp.pl&mode=popup&ui_mode=card', 'https://www.wp.pl/', 'subdocument'],
    ['https://livebar.onet.pl/desktop/02a91f84-1fd4-4d29-98fc-8c4d78b258d7', 'https://www.onet.pl/', 'subdocument'], ['https://secure.payu.com/api/v2_1/orders', 'https://sklep.example/', 'subdocument'], ['https://www.paypal.com/smart/buttons?x=1', 'https://sklep.example/', 'subdocument'],
    ['https://www.google.com/recaptcha/api2/anchor?ar=1&k=abc', 'https://sklep.example/', 'subdocument'], ['https://challenges.cloudflare.com/turnstile/v0/api.js', 'https://sklep.example/', 'script'], ['https://www.youtube.com/embed/dQw4w9WgXcQ', 'https://blog.example/', 'subdocument'],
    ['https://www.gov.pl/img/logo.png', 'https://www.gov.pl/', 'image'], ['https://cdn.jsdelivr.net/npm/vue@3/dist/vue.global.js', 'https://blog.example/', 'script'], ['https://geowidget.inpost.pl/inpost-geowidget.js', 'https://sklep.example/', 'script'], ['https://login.example.com/session/refresh?token=1', 'https://app.example.com/', 'xmlhttprequest'],
  ];
  const bad = [['https://securepubads.g.doubleclick.net/tag/js/gpt.js', 'https://www.onet.pl/', 'script'], ['https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js', 'https://blog.example/', 'script'], ['https://static.criteo.net/js/ld/publishertag.js', 'https://www.wp.pl/', 'script'], ['https://www.google-analytics.com/analytics.js', 'https://blog.example/', 'script'], ['https://ib.adnxs.com/ut/v3/prebid', 'https://www.wp.pl/', 'xmlhttprequest']];
  assert.deepEqual(good.filter((x) => hit(...x)).map((x) => x[0]), [], 'zablokowane zwykłe adresy'); assert.deepEqual(bad.filter((x) => !hit(...x)).map((x) => x[0]), [], 'przepuszczone reklamy');
};
