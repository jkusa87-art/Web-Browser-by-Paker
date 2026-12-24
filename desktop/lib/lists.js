'use strict';
/* Listy filtrów: domyślny zestaw Brave, listy AdGuarda i polskie. Trzecia wartość: 1 = lista może używać skryptów „trusted” (tak jak w Brave). */
const U = 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/gh-pages/', B = 'https://raw.githubusercontent.com/brave/adblock-lists/master/', G = 'https://raw.githubusercontent.com/AdguardTeam/FiltersRegistry/master/platforms/extension/ublock/filters/';
const need = true, extra = false;
const MAIN = [
  [U + 'filters/filters.min.txt', need, 1], [U + 'filters/privacy.min.txt', need, 1], [U + 'filters/badware.min.txt', extra, 1], [U + 'filters/resource-abuse.min.txt', extra, 1], [U + 'filters/unbreak.min.txt', need, 1], [U + 'filters/quick-fixes.min.txt', extra, 1], [U + 'filters/ubo-link-shorteners.min.txt', extra, 1],
  [U + 'thirdparties/easylist.txt', need, 0], [U + 'thirdparties/easyprivacy.txt', need, 0],
  [B + 'brave-unbreak.txt', need, 1], [B + 'brave-lists/brave-unbreak.txt', extra, 1], [B + 'brave-lists/brave-specific.txt', extra, 1], [B + 'brave-lists/brave-social.txt', extra, 1], [B + 'brave-lists/brave-sugarcoat.txt', extra, 1], [B + 'brave-lists/brave-firstparty.txt', need, 1], [B + 'brave-lists/brave-firstparty-regional.txt', extra, 1],
  [G + '2_without_easylist.txt', need, 0], [G + '17.txt', extra, 0],
];
/* Polskie listy pobiera dopiero komputer użytkownika; nie ma ich w instalatorze (osobne licencje). */
const LOCAL = [['https://raw.githubusercontent.com/MajkiIT/polish-ads-filter/master/polish-adblock-filters/adblock.txt', extra, 0], ['https://easylist-downloads.adblockplus.org/easylistpolish.txt', extra, 0]];
const COOKIES = [[U + 'thirdparties/easylist-cookies.txt', need, 0], [U + 'filters/annoyances-cookies.txt', extra, 1], [B + 'brave-lists/brave-cookie-specific.txt', extra, 1], [B + 'brave-lists/brave-elc-resources.txt', extra, 1], [B + 'brave-lists/brave-cookie-notice-blocker-exceptions.txt', extra, 1]];
const RESOURCES = { brave: 'https://raw.githubusercontent.com/brave/adblock-resources/master/dist/resources.json', ublock: 'https://raw.githubusercontent.com/ghostery/adblocker/master/packages/adblocker/assets/ublock-origin/resources.json' };
/* Strony oszustów: lista CERT Polska oraz listy HaGeZi (oszustwa, fałszywe sklepy, wyłudzenia, wirusy; GPL-3.0). */
const CERT = 'https://hole.cert.pl/domains/v2/domains.txt', THREATS = ['https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/tif.mini-onlydomains.txt', 'https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/fake-onlydomains.txt'];

/* Warunki „!#if” z list uBlock: silnik ich nie zna, więc zostawiamy tylko część dla przeglądarki Chromium na komputerze. */
const TRUE = new Set(['ext_ublock', 'env_chromium', 'cap_user_stylesheet', 'env_edge']);
function condition(s) {
  const t = s.match(/&&|\|\||!|\(|\)|[\w.-]+/g) || []; let i = 0;
  const atom = () => { const x = t[i++]; if (x === '!') return !atom(); if (x === '(') { const v = or(); i++; return v; } return x === 'true' || TRUE.has(x); };
  const and = () => { let v = atom(); while (t[i] === '&&') { i++; const w = atom(); v = v && w; } return v; }, or = () => { let v = and(); while (t[i] === '||') { i++; const w = and(); v = v || w; } return v; };
  return or();
}
function prepare(text) {
  const out = [], stack = []; let on = true;
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('!#if')) { stack.push(on); on = on && condition(line.slice(4)); continue; }
    if (line.startsWith('!#else') && stack.length) { on = stack[stack.length - 1] && !on; continue; }
    if (line.startsWith('!#endif') && stack.length) { on = stack.pop(); continue; }
    if (on && line && line[0] !== '!') out.push(line);
  }
  return out.join('\n');
}
/* Skrypty pomocnicze uBlock w formacie silnika adblock-rust. */
function resources(brave, ublock) {
  const b64 = (s) => Buffer.from(s, 'utf8').toString('base64'), out = [...brave], have = new Set(out.map((x) => x.name));
  for (const x of ublock.scriptlets) if (!have.has(x.name)) out.push({ name: x.name, aliases: x.aliases || [], kind: { mime: /\.fn$/.test(x.name) ? 'fn/javascript' : 'application/javascript' }, content: b64(x.body), dependencies: x.dependencies || [], permission: x.requiresTrust ? 1 : 0 });
  const MIME = new Set(['text/css', 'image/gif', 'text/html', 'application/javascript', 'application/json', 'audio/mp3', 'video/mp4', 'image/png', 'text/plain', 'text/xml']);
  for (const x of ublock.redirects) { const [m, enc] = x.contentType.split(';'); if (MIME.has(m) && !have.has(x.name)) out.push({ name: x.name, aliases: x.aliases || [], kind: { mime: m }, content: enc ? x.body : b64(x.body) }); }
  return out;
}
module.exports = { MAIN, LOCAL, COOKIES, RESOURCES, CERT, THREATS, prepare, resources, condition };
