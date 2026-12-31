'use strict';
/* Tryb rodzinny: listy stron dla dorosłych i hazardu, bezpieczne wyszukiwanie, słowa w adresie. Hasło rodzica jest zapisane tylko jako skrót. */
const crypto = require('crypto');
/* Listy HaGeZi: 31.12.2026 konto autora zniknęło z GitHuba, dlatego bierzemy je z jego kopii na GitLabie, a w razie kłopotów z następnych adresów. */
const FROM = ['https://gitlab.com/hagezi/mirror/-/raw/main/dns-blocklists/wildcard/', 'https://cdn.jsdelivr.net/gh/hagezi/dns-blocklists@latest/wildcard/', 'https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/'], H = FROM[0], mirrors = (u) => (u.startsWith(H) ? FROM.map((x) => x + u.slice(H.length)) : [u]);
const S = 'https://raw.githubusercontent.com/StevenBlack/hosts/master/alternates/';
const LISTS = [H + 'nsfw-onlydomains.txt', S + 'gambling-only/hosts', H + 'nosafesearch-onlydomains.txt', H + 'doh-vpn-proxy-bypass-onlydomains.txt'];
/* Przemoc i drastyczne nagrania: nie ma na to utrzymywanej listy, więc jest krótka własna. */
const OWN = 'bestgore.fun documentingreality.com kaotic.com theync.com crazyshit.com goregrish.com seegore.com livegore.com efukt.com watchpeopledie.tv hoodsite.com deathaddict.co runthegauntlet.org 4chan.org 4channel.org 8kun.top chaturbate.com omegle.com ome.tv onlyfans.com fansly.com pornhub.com xvideos.com xnxx.com xhamster.com redtube.com youporn.com showup.tv zbiornik.com roksa.pl odloty.pl datezone.com stripchat.com bongacams.com livejasmin.com totalcasino.pl sts.pl efortuna.pl superbet.pl betclic.pl betfan.pl fuksiarz.pl lvbet.pl etoto.pl totolotek.pl'.split(' ');
const WORDS = /(^|[^a-z])(porno?|pornhub|xxx|seks|sexkamer\w*|sexcam\w*|erotyk\w*|nsfw|hentai|gore|camgirls?|escort|kasyno|casino|bukmacher\w*)([^a-z]|$)|porn|xvideo|hentai/i;
const QUERY = /\b(porn\w*|xxx|seks\w* film\w*|sex video\w*|hentai|nagie|naga|naked|nude\w*|gore video\w*|egzekucj\w* film\w*)\b/i;
const parse = (text) => { const out = []; for (const l of text.split(/\r?\n/)) { const x = l.trim().replace(/^(0\.0\.0\.0|127\.0\.0\.1)\s+/, '').split(/\s/)[0]; if (x && x[0] !== '#' && x.includes('.') && x !== '0.0.0.0') out.push(x.toLowerCase()); } return out; };
const has = (set, h) => { for (;;) { if (set.has(h)) return true; const i = h.indexOf('.'); if (i < 0) return false; h = h.slice(i + 1); } };
const strip = (h) => h.replace(/^www\./, '');
function create({ config }) {
  let set = new Set(OWN);
  const on = () => !!config().family;
  const allowed = (h) => (config().familyAllow || []).some((x) => h === x || h.endsWith('.' + x));
  /* true = strona zablokowana */
  function blocked(url) {
    if (!on()) return false; let u; try { u = new URL(url); } catch { return false; } if (!/^https?:$/.test(u.protocol)) return /^(file|view-source):$/.test(u.protocol) ? false : false;
    const h = strip(u.hostname.toLowerCase()); if (allowed(h)) return false; if ((config().familyBlock || []).some((x) => h === x || h.endsWith('.' + x))) return true;
    if (has(set, h) || WORDS.test(h)) return true;
    const q = u.searchParams.get('q') || u.searchParams.get('query') || u.searchParams.get('p') || u.searchParams.get('search_query') || ''; return QUERY.test(q);
  }
  /* bezpieczne wyszukiwanie: zwraca poprawiony adres albo '' */
  function safeUrl(url) {
    if (!on()) return ''; let u; try { u = new URL(url); } catch { return ''; } const h = strip(u.hostname), want = (k, v) => { if (u.searchParams.get(k) === v) return ''; u.searchParams.set(k, v); return u.href; };
    if (/^google\.\w+(\.\w+)?$|^images\.google\./.test(h) && /^\/(search|images|imghp)/.test(u.pathname)) return want('safe', 'active'); if (h === 'bing.com' && /^\/(search|images|videos)/.test(u.pathname)) return want('adlt', 'strict'); if (h === 'duckduckgo.com' && u.searchParams.has('q')) return want('kp', '1');
    if (h === 'search.brave.com' && u.searchParams.has('q')) return want('safesearch', 'strict'); if (h === 'ecosia.org' && u.searchParams.has('q')) return want('sfs', 'true'); return '';
  }
  const headers = (url) => (on() && /(^|\.)(youtube(-nocookie)?\.com|youtubei\.googleapis\.com)$/.test((() => { try { return new URL(url).hostname; } catch { return ''; } })()) ? { 'YouTube-Restrict': 'Strict' } : null);
  return { on, blocked, safeUrl, headers, load: (texts) => { const s = new Set(OWN); for (const t of texts) for (const x of parse(t)) s.add(x); set = s; }, size: () => set.size };
}
const seal = (pass) => { const salt = crypto.randomBytes(16); return { salt: salt.toString('base64'), hash: crypto.scryptSync(pass, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 1 << 26 }).toString('base64') }; };
const opens = (s, pass) => { try { const h = Buffer.from(s.hash, 'base64'); return h.length === 32 && crypto.timingSafeEqual(h, crypto.scryptSync(String(pass), Buffer.from(s.salt, 'base64'), 32, { N: 32768, r: 8, p: 1, maxmem: 1 << 26 })); } catch { return false; } };
module.exports = { create, LISTS, HAGEZI: H, mirrors, parse, has, seal, opens };
