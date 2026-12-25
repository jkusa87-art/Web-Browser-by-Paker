'use strict';
/* Rozpoznawanie oszustw na komputerze użytkownika: nic nie jest nigdzie wysyłane.
   Scenariusze według raportów CERT Polska i CSIRT KNF: fałszywe inwestycje, podrobione OLX, Allegro, banki i kurierzy, „fałszywa CAPTCHA”, fałszywa pomoc techniczna. */
const { domainToUnicode } = require('url');
/* marka: [słowo w adresie, nazwa, prawdziwe domeny, nazwa jest też zwykłym słowem] */
const BRANDS = [
  ['olx', 'OLX', 'olx.pl olx.com olxgroup.com olx.ua olx.ro olx.pt olx.bg'], ['allegro', 'Allegro', 'allegro.pl allegro.cz allegro.sk allegro.hu allegro.eu allegrolokalnie.pl allegro.tech allegropay.pl allegrostatic.com allegroimg.com', true], ['allegrolokalnie', 'Allegro Lokalnie', 'allegrolokalnie.pl'],
  ['vinted', 'Vinted', 'vinted.pl vinted.com vinted.net'], ['inpost', 'InPost', 'inpost.pl inpost.eu paczkomaty.pl easypack24.net inpostgroup.com'], ['paczkomat', 'InPost', 'inpost.pl paczkomaty.pl'], ['dhl', 'DHL', 'dhl.com dhl.pl dhl.de dhlparcel.pl dhl24.com.pl'], ['dpd', 'DPD', 'dpd.com dpd.com.pl dpd.pl dpdgroup.com'], ['fedex', 'FedEx', 'fedex.com'], ['novaposhta', 'Nova Poshta', 'novaposhta.ua novapost.com'], ['colissimo', 'Colissimo', 'colissimo.fr laposte.fr laposte.net'], ['chronopost', 'Chronopost', 'chronopost.fr'], ['royalmail', 'Royal Mail', 'royalmail.com'], ['postnl', 'PostNL', 'postnl.nl postnl.be postnl.com'], ['ceskaposta', 'Česká pošta', 'ceskaposta.cz postaonline.cz'], ['pocztapolska', 'Poczta Polska', 'poczta-polska.pl pocztapolska.pl envelo.pl'],
  ['orlen', 'Orlen', 'orlen.pl orlen.com orlenpaczka.pl orlen.cz orlen.de'], ['pkobp', 'PKO BP', 'pkobp.pl ipko.pl pkoleasing.pl'], ['ipko', 'PKO BP', 'ipko.pl pkobp.pl ipkobiznes.pl'], ['inteligo', 'Inteligo', 'inteligo.pl'], ['mbank', 'mBank', 'mbank.pl mbank.com mbank.cz mbank.sk'], ['pekao', 'Bank Pekao', 'pekao.com.pl pekao24.pl pekao.pl peopay.pl pekaobiznes24.pl'],
  ['santander', 'Santander', 'santander.pl santander.com centrum24.pl santanderconsumer.pl santander.co.uk santander.de santanderbank.com'], ['bankmillennium', 'Bank Millennium', 'bankmillennium.pl'], ['aliorbank', 'Alior Bank', 'aliorbank.pl'], ['ingbank', 'ING', 'ingbank.pl ing.pl ing.com'], ['bnpparibas', 'BNP Paribas', 'bnpparibas.pl bnpparibas.com bnpparibas'], ['creditagricole', 'Credit Agricole', 'credit-agricole.pl credit-agricole.com credit-agricole.fr'], ['velobank', 'VeloBank', 'velobank.pl'], ['nestbank', 'Nest Bank', 'nestbank.pl'], ['revolut', 'Revolut', 'revolut.com revolut.me'],
  ['facebook', 'Facebook', 'facebook.com facebook.net fb.com fb.me fbcdn.net messenger.com meta.com'], ['instagram', 'Instagram', 'instagram.com cdninstagram.com'], ['whatsapp', 'WhatsApp', 'whatsapp.com whatsapp.net wa.me'], ['netflix', 'Netflix', 'netflix.com netflix.net'], ['spotify', 'Spotify', 'spotify.com spotify.link scdn.co'], ['paypal', 'PayPal', 'paypal.com paypal.me paypalobjects.com'], ['microsoft', 'Microsoft', 'microsoft.com microsoftonline.com live.com office.com office365.com microsoft365.com sharepoint.com windows.net azure.com microsoftstore.com'], ['chatgpt', 'ChatGPT', 'chatgpt.com openai.com'], ['binance', 'Binance', 'binance.com binance.org'], ['steamcommunity', 'Steam', 'steamcommunity.com steampowered.com'],
  ['mobywatel', 'mObywatel', 'mobywatel.gov.pl gov.pl'], ['epuap', 'ePUAP', 'epuap.gov.pl gov.pl'], ['biedronka', 'Biedronka', 'biedronka.pl biedronka.com zakupy.biedronka.pl', true], ['lidl', 'Lidl', 'lidl.pl lidl.com lidl.de lidl-sklep.pl'], ['aldi', 'ALDI', 'aldi.pl aldi.com aldi.us aldi.co.uk aldi-sued.de aldi-nord.de'], ['mediaexpert', 'Media Expert', 'mediaexpert.pl'], ['tauron', 'Tauron', 'tauron.pl tauron-dystrybucja.pl'],
].map(([w, name, ok, common]) => ({ w, name, ok: ok.split(' '), common: !!common }));
const SECOND = new Set('com net org edu gov info biz co ac waw gda szczecin wroclaw krakow poznan lodz katowice lublin slask malopolska'.split(' '));
const inDomain = (h, d) => h === d || h.endsWith('.' + d);
function base(h) { const p = h.split('.'); return p.length > 2 && p[p.length - 1].length === 2 && SECOND.has(p[p.length - 2]) ? p.slice(-3).join('.') : p.slice(-2).join('.'); }
const LOOK = { 'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'х': 'x', 'у': 'y', 'і': 'i', 'ӏ': 'l', 'ο': 'o', 'α': 'a', 'ı': 'i', 'ł': 'l', 'ó': 'o', 'ą': 'a', 'ę': 'e', '0': 'o', '1': 'l', '3': 'e', '5': 's', '@': 'a' };
const flat = (s) => [...s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')].map((c) => LOOK[c] || c).join('').replace(/rn/g, 'm').replace(/vv/g, 'w');
const official = (h, b) => b.ok.some((d) => inDomain(h, d));
/* słowo.kraj, np. vinted.fr: takie adresy zwykle należą do samej firmy */
const national = (h, b) => { const d = base(h), [l, ...t] = d.split('.'); return l === b.w && /^([a-z]{2}|com|eu)$/.test(t.join('.')) && !/^(tk|ml|ga|cf|gq|cc|ws|to|pw|su|ru|cn)$/.test(t.join('.')); };

/* Ocena samego adresu: 'fake' = na pewno udaje, 'like' = zawiera nazwę firmy (decyduje dopiero treść strony). */
function address(url) {
  let h; try { const u = new URL(url); if (!/^https?:$/.test(u.protocol)) return null; h = domainToUnicode(u.hostname).toLowerCase().replace(/\.$/, ''); } catch { return null; }
  if (!h.includes('.') || /^[\d.]+$/.test(h) || inDomain(h, 'gov.pl')) return null;
  const mine = BRANDS.find((b) => official(h, b)); if (mine) return { official: mine.name };
  const label = base(h).split('.')[0], parts = h.split(/[.-]/);
  for (const b of BRANDS) {
    if (national(h, b)) return { official: b.name };
    if (b.ok.some((d) => d.includes('.') && new RegExp('(^|[.-])' + d.replace(/[.]/g, '[.-]') + '[.-]').test(h) && !inDomain(h, d)) && !/(^|\.)(web\.archive\.org|translate\.goog)$/.test(h)) return { kind: 'fake', name: b.name }; // olx.pl-dostawa.xyz
    if (label !== b.w && label.length >= b.w.length && flat(label) === b.w) return { kind: 'fake', name: b.name }; // a11egro.pl, аllegro.pl
  }
  const all = BRANDS.filter((b) => parts.includes(b.w) || h.replace(/-/g, '').split('.').some((x) => b.w.length >= 6 && x.includes(b.w))); if (all.length) return { kind: 'like', name: all[0].name, common: all[0].common };
  const near = BRANDS.find((b) => b.w.length >= 6 && distance1(label, b.w)); return near ? { kind: 'like', name: near.name, common: near.common } : null;
}
function distance1(a, b) { if (a === b || Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2)); }

/* ───── fałszywe inwestycje ───── */
const FIRM = /\b(orlen\w*|baltic pipe|pkn|pge|tauron\w*|kghm|energa|lotos\w*|pgnig|gaz-?system\w*|pko|polsk\w+ gaz\w*|tesl\w+|nvidi\w+|amazon\w*|rządow\w+|narodow\w+ (program|platform|projekt)\w*)\b/i;
const INVEST = /(inwest(ycj|uj|ow)|akcj(e|i|ami) (spółk|orlen|pge|kghm|firm)|platform\w+ (handlow|inwest|transakc|trading)|kryptowalut|bitcoin|tradin|kwantow\w+ (system|ai|platform)|algorytm\w* handl|crypto|\binvest(ment|ing|or)?\b)/i;
const PROMISE = [/zarabia(j|ć|ją|m) (od|do|nawet|już|bez|co)|zarobi(ć|sz|li|łem|łam) (od|do|nawet|już|ponad)/i, /(gwarantowan\w+|pewn\w+|wysok\w+|szybk\w+|stabiln\w+) (zysk|zarob|doch|zwrot)|guaranteed (profit|return|income)/i, /(pasywn\w+ doch|doch\w+ pasywn|passive income)/i, /bez (ryzyka|doświadczenia|wiedzy)|risk[- ]free|no experience/i, /\d[\d  .]{1,8}(zł|pln|euro|€|\$|usd) ?(dziennie|tygodniowo|miesięcznie|na miesiąc|na tydzień|w miesiąc|per (day|week|month)|a (day|week))/i, /(minimaln\w+ (depozyt|wpłat|kwot)|wpłat\w* (już )?od|zaczni\w+ (już )?od|kapitał\w* (początkow\w+ )?od|minimum deposit) ?\d*/i, /(liczba|ilość) miejsc (jest )?ograniczon|ostatnie (wolne )?miejsca|tylko dziś|zostało \d+ miejsc|limited (spots|places)/i, /(zostaw|podaj|wypełnij)[^.]{0,40}(numer|telefon|kontakt|formularz)|(konsultant|menedżer|manager|ekspert|doradca)[^.]{0,40}(zadzwoni|skontaktuje|oddzwoni)|our (manager|agent|specialist) will (call|contact)/i, /(każdy|wszyscy) (polak|obywatel|mieszka)\w*/i];
function invest(text) { const t = String(text || '').replace(/\s+/g, ' ').slice(0, 8000); if (!INVEST.test(t)) return 0; const n = PROMISE.filter((r) => r.test(t)).length; return n + (FIRM.test(t) ? 1 : 0); }

/* ───── polecenia podrzucane do schowka („fałszywa CAPTCHA”) ───── */
function command(text) {
  const s = String(text || '').slice(0, 20000); if (s.length < 12) return false;
  return /\b(powershell|pwsh)(\.exe)?\b[^\n]{0,400}(\b(iex|irm|iwr|invoke-\w+)\b|-e(nc\w*|c)?\s+[a-z0-9+/=]{20,}|downloadstring|-w(indowstyle)?\s+(h|1)\w*|frombase64|https?:)/i.test(s) || /\b(iex|invoke-expression)\b[^\n]{0,200}(irm|iwr|https?:|downloadstring)|\b(irm|iwr)\b[^\n]{0,200}\|\s*iex/i.test(s) || /\bmshta(\.exe)?\b\s*["']?\s*(https?:|javascript:|vbscript:|\\\\)/i.test(s)
    || /\bcmd(\.exe)?\b\s*\/[ckv][^\n]{0,300}(curl|certutil|bitsadmin|powershell|mshta|msiexec|finger|https?:)/i.test(s) || /\b(certutil|bitsadmin|msiexec|regsvr32|rundll32|wscript|cscript|conhost)(\.exe)?\b[^\n]{0,200}(https?:|\\\\[\w.-]+@?(ssl)?\\)/i.test(s) || /\bcurl\b[^\n]{0,300}\|\s*(cmd|powershell)/i.test(s);
}

/* ───── ocena treści strony: sygnały zbiera preload-page.js ───── */
const NEWS = /(^|\.)(onet\.pl|wp\.pl|interia\.pl|gazeta\.pl|wyborcza\.pl|rmf24\.pl|tvn24\.pl|polsatnews\.pl|tvp\.pl|tvp\.info|bankier\.pl|money\.pl|businessinsider\.com\.pl|pap\.pl|rp\.pl|forsal\.pl|gazetaprawna\.pl|niebezpiecznik\.pl|sekurak\.pl|cert\.pl|knf\.gov\.pl|wikipedia\.org|google\.\w+(\.\w+)?|youtube\.com|facebook\.com|x\.com|twitter\.com|reddit\.com|wykop\.pl|linkedin\.com|github\.com|microsoft\.com|bing\.com|duckduckgo\.com|brave\.com|pakersoft\.com|allegro\.pl|olx\.pl)$/;
function page(url, s) {
  let h; try { h = new URL(url).hostname.toLowerCase(); } catch { return null; }
  if (!s || NEWS.test(h) || h.endsWith('.gov.pl')) return null; const a = address(url); if (a && a.official) return null;
  const text = String(s.text || '').slice(0, 8000), title = String(s.title || '').slice(0, 300), secret = s.password || s.card || s.blik || s.pesel;
  if (text.length < 3000 && /(win(dows)?|⊞)\s*\]?\s*(\+|i|and|oraz)\s*\[?\s*(r|x)\b/i.test(text) && /(ctrl|control)\s*\]?\s*\+\s*\[?\s*v\b/i.test(text)) return { why: 'command' };
  if (a && a.kind === 'like' && secret && (!a.common || new RegExp(a.name, 'i').test(title + ' ' + text.slice(0, 1500)))) return { why: 'fake', name: a.name };
  if (secret) { const b = BRANDS.find((x) => new RegExp('^\\W*' + x.name.replace(/\s/g, '\\s?') + '\\b|\\b(zaloguj( się)? do|logowanie do|log ?in to|sign in to) ' + x.name + '\\b', 'i').test(title)); if (b && !b.common) return { why: 'fake', name: b.name }; }
  if (text.length < 6000 && /(windows|microsoft|defender)/i.test(text) && /(zablokowan|zainfekowan|wirus|trojan|spyware|infected|blocked|virus)/i.test(text) && /(zadzwoń|zadzwonić|infolini|wsparci\w+ techniczn|call (now|us|support|microsoft)|toll[- ]?free)/i.test(text) && /(\+?\d[\d\s().-]{8,}\d)/.test(text)) return { why: 'support' };
  const n = invest(title + ' ' + text); if (n >= 3 && (s.phone || s.email) && (n >= 4 || FIRM.test(title + ' ' + text))) return { why: 'invest' };
  return null;
}
/* Pobrany plik: program przebrany za dokument albo zdjęcie. */
const disguised = (name) => /\.(pdf|docx?|xlsx?|pptx?|jpe?g|png|gif|mp[34]|avi|mkv|txt|zip|rar)[\s_.]*\.(exe|scr|com|bat|cmd|js|jse|vbs|lnk|msi|hta|pif|ps1|wsf)$/i.test(name) || /[\u202a-\u202e\u2066-\u2069]/.test(name);
module.exports = { BRANDS, address, page, invest, command, disguised, base, social: { invest: INVEST.source, firm: FIRM.source, promise: PROMISE.map((r) => r.source) } };
