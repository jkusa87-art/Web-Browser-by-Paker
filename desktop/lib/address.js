'use strict';
// Pasek adresu: co użytkownik wpisał – adres czy hasło do wyszukiwania.
const ENGINES = Object.freeze({
  google: ['Google', 'https://www.google.com/search?q='],
  duckduckgo: ['DuckDuckGo', 'https://duckduckgo.com/?q='],
  brave: ['Brave Search', 'https://search.brave.com/search?q='],
  startpage: ['Startpage', 'https://www.startpage.com/sp/search?query='],
  ecosia: ['Ecosia', 'https://www.ecosia.org/search?q='],
  bing: ['Bing', 'https://www.bing.com/search?q='],
});
const engine = (id) => (Object.hasOwn(ENGINES, id) ? id : 'google');
const search = (text, id) => ENGINES[engine(id)][1] + encodeURIComponent(text);
const web = (u) => { try { return /^https?:$/.test(new URL(u).protocol); } catch { return false; } };
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
/* Wynik: { url, upgraded } – upgraded znaczy, że https dopisaliśmy sami i wolno wrócić do http, gdy serwer go nie obsługuje. */
function parse(input, id) {
  const s = String(input || '').trim().slice(0, 16000);
  if (!s) return null;
  if (/^\?\s*\S/.test(s)) return { url: search(s.replace(/^\?\s*/, ''), id), upgraded: false };
  if (/^https?:\/\//i.test(s)) { try { return { url: new URL(s).href, upgraded: false }; } catch { return { url: search(s, id), upgraded: false }; } }
  if (/^(file:\/\/|view-source:https?:\/\/)/i.test(s)) { try { return { url: new URL(s).href, upgraded: false }; } catch { /* niżej: szukanie */ } }
  if (/^about:blank$/i.test(s)) return { url: 'about:blank', upgraded: false };
  if (!/\s/.test(s) && !/^[^/?#]*@/.test(s)) {
    if (/^(localhost|\d{1,3}(\.\d{1,3}){3}|\[[0-9a-f:]+\])(:\d{1,5})?([/?#].*)?$/i.test(s)) { try { return { url: new URL('http://' + s).href, upgraded: false }; } catch { /* szukanie */ } }
    if (/^([\p{L}\p{N}_-]+\.)+(xn--[a-z0-9-]+|\p{L}{2,})\.?(:\d{1,5})?([/?#].*)?$/iu.test(s)) { try { return { url: new URL('https://' + s).href, upgraded: true }; } catch { /* szukanie */ } }
  }
  return { url: search(s, id), upgraded: false };
}
module.exports = { ENGINES, engine, search, parse, web, host };
