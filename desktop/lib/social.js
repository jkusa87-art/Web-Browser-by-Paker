/* Wspólny plik Bezpiecznej Przeglądarki i Bezpiecznych Komunikatorów; źródło: jkusa87-art.github.io/wspolne/ochrona/rozmowy.js. Przed nim wczytywany jest oszustwa.js (PakerScam).
   Strażnik Facebooka i komunikatorów. Działa w odizolowanym świecie karty: strona go nie widzi, a treść rozmów nigdzie nie jest wysyłana ani zapisywana.
   Nie dokłada niczego do wpisów i wiadomości: oznacza je atrybutem, a napis rysuje CSS. */
(function (cfg) {
  'use strict';
  const T = cfg.text, rx = (s) => new RegExp(s, 'i'), inv = rx(cfg.invest), firm = rx(cfg.firm), pro = cfg.promise.map(rx), S = typeof PakerScam === 'undefined' ? null : PakerScam, why = cfg.kinds || {}; // eslint-disable-line no-undef
  const trusted = (h) => (cfg.good || []).some((d) => h === d || h.endsWith('.' + d));
  /* ───── wiadomości ───── */
  const BLIK = /\bblik\w*/i, ASK = /(pożycz|pozycz|prześl|przesl|podaj|podasz|wyśl|wysl|podeśl|podesl|przelej|przelał|przelac|przelać|zapłac|zaplac|zapłać|wygeneruj|potrzebuj|masz (może )?(blik|konto|aplikacj)|możesz|mozesz|dasz rad|oddam|zwróc|pilne|pilnie|send me|lend me|borrow)/i, URGENT = /(pożycz|pozycz|oddam|zwrócę|zwroce|pilne|pilnie|natychmiast|lend me|borrow|urgent)/i;
  const MONEY = /\b(przelew\w*|przelej|przelać|przelac|pieniąd\w*|pieniad\w*|kas[ęye]|gotówk\w*|pożyczk\w*|\d{2,6} ?(zł|zl|pln|eur|€))/i, PHONE = /(zepsu|zgubi|rozbi|utopi|ukradli)\w*.{0,25}(telefon|komórk)|(to )?m[óo]j nowy numer|new (phone )?number/i, VOTE = /(zagłosuj|zaglosuj|oddaj głos|głos(uj)? na).{0,120}https?:/i, CODE = /(kod|code)\b.{0,50}(prześl|przesl|wyśl|wysl|podaj|podeśl|podesl|przyszed|dosta(łe|ni)|send)|(prześl|przesl|wyśl|wysl|podaj|podeśl|podesl|send).{0,40}\b(kod|code)\b/i;
  const MOVE = /\b(whats ?app\w*|telegram\w*|viber\w*)\b/i, PAY = /(odbier\w*|odbi[óo]r|otrzyma\w*|potwierd\w*).{0,40}(pieniąd|pieniad|płatno|platno|środk|srodk|wpłat)/i, WORDS = /\b(blik\w*|przelew\w*|przelej\w*|cvv|cvc|numer\w* karty|bitcoin\w*|kryptowalut\w*|western union|paysafecard)/gi;
  const shop = /(^|\.)(olx|vinted|allegrolokalnie)\./.test(cfg.host), feed = /(^|\.)(facebook|instagram)\.|^(www\.)?(x|twitter)\./.test(cfg.host);
  function message(s) { // 'ask' = prośba o pieniądze lub kod, 'shop' = wyprowadzanie z serwisu
    if (s.length < 6 || s.length > 1200) return ''; if (shop && (MOVE.test(s) || PAY.test(s))) return 'shop'; const k = S && S.check(s, { trusted }); if (k) return '!' + k.kind;
    return (BLIK.test(s) && ASK.test(s)) || (MONEY.test(s) && URGENT.test(s)) || (PHONE.test(s) && (MONEY.test(s) || /napisz|whatsapp|zapisz/i.test(s))) || VOTE.test(s) || (CODE.test(s) && !/kod\w* (pocztow|rabatow|promoc|źród|zrod|kreskow|qr|błęd|bled)/i.test(s)) ? 'ask' : '';
  }
  /* wpis na tablicy: powód do pokazania albo '' */
  const post = (s, ad) => { if (scam(s)) return T.scam; const k = S && s.length > 40 && S.check(s, { trusted, ad: true }); return k && (ad || (k.level === 2 && /^(invest|job|prize|parcel|account|seed)$/.test(k.kind))) ? why[k.kind] + ' ' + why.show : ''; };
  const scam = (s) => { if (s.length < 60 || !inv.test(s)) return false; const n = pro.filter((r) => r.test(s)).length; return n >= 2 || (n > 0 && firm.test(s)); };
  /* ───── wpisy sponsorowane ───── */
  const LABEL = new Set('sponsorowane|sponsored|gesponsert|sponsorisé|sponsorizzato|publicidad|patrocinado|gesponsord|sponzorováno|sponzorované|спонсорована|реклама|sponsorlu|赞助内容'.split('|')), same = (s) => LABEL.has(String(s || '').replace(/[\u00ad\u200b-\u200f\s·]+/g, '').toLowerCase());
  function sponsored(a) {
    if (a.querySelector('a[href*="/ads/about"],a[href*="about/ads"]')) return true; let n = 0;
    for (const e of a.querySelectorAll('[aria-label],[aria-labelledby],use,span')) {
      if (++n > 260) break; if (same(e.getAttribute('aria-label'))) return true; const by = e.getAttribute('aria-labelledby'); if (by) for (const id of by.split(/\s+/)) { const x = document.getElementById(id); if (x && same(x.textContent)) return true; }
      const href = e.tagName.toLowerCase() === 'use' && (e.getAttribute('xlink:href') || e.getAttribute('href')); if (href && href[0] === '#') { const x = document.getElementById(href.slice(1)); if (x && same(x.textContent)) return true; }
      if (e.tagName === 'SPAN' && e.textContent.length < 90 && e.textContent.length > 5) { if (same(e.textContent)) return true; if (e.children.length > 5 && same([...e.children].filter((c) => { const s = getComputedStyle(c); return s.position !== 'absolute' && s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0'; }).sort((x, y) => (+getComputedStyle(x).order || 0) - (+getComputedStyle(y).order || 0)).map((c) => c.textContent).join(''))) return true; }
    }
    return false;
  }
  const q = (s) => '"' + s.replace(/["\\]/g, '\\$&') + '"', style = document.createElement('style');
  style.textContent = `[data-paker=ad]>*{display:none!important}[data-paker=scam]>*{filter:blur(16px)!important;pointer-events:none!important;user-select:none!important}[data-paker]{cursor:pointer!important;min-height:44px}[data-paker=ad]::before{content:${q('🛡 ' + T.ad)};display:block;margin:6px 0;padding:12px 16px;border-radius:10px;background:rgba(130,140,160,.18);color:inherit;font:600 14px/1.35 system-ui,sans-serif}[data-paker=scam]::before{content:"⚠ " attr(data-paker-why);display:block;position:relative;z-index:9;margin:6px;padding:14px 16px;border-radius:10px;background:#c62828;color:#fff;font:700 15px/1.4 system-ui,sans-serif}::highlight(paker-money){background-color:#ffd54f;color:#3a2500}`;
  /* ───── pasek ostrzeżenia ───── */
  let bar = null, source = null; const quiet = new Set(), sum = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33) ^ s.charCodeAt(i); return (h >>> 0).toString(36); };
  /* „Rozumiem” pamiętamy jako skrót liczbowy, żeby ta sama wiadomość nie ostrzegała po każdym otwarciu */
  const KEEP = 'paker-ok'; try { for (const x of (localStorage.getItem(KEEP) || '').split(',')) if (x) quiet.add(x); } catch { /* brak pamięci strony */ }
  const calm = (e) => { quiet.add(key(e)); try { localStorage.setItem(KEEP, [...quiet].slice(-300).join(',')); } catch { /* brak pamięci strony */ } };
  function warn(kind, text, el, more) {
    hide(); source = el || null; bar = document.createElement('div'); const root = bar.attachShadow({ mode: 'closed' }), box = document.createElement('div'); bar.setAttribute('data-paker-bar', kind); bar.style.cssText = 'all:initial;position:fixed;left:0;right:0;top:0;z-index:2147483647';
    box.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:10px;justify-content:center;padding:12px 18px;background:#c62828;color:#fff;font:600 15px/1.4 system-ui,sans-serif;box-shadow:0 6px 22px rgba(0,0,0,.35)'; const t = document.createElement('span'); t.setAttribute('role', 'alert'); t.textContent = '⚠ ' + text; t.style.cssText = 'max-width:760px'; box.append(t);
    const btn = (label, main, f) => { const b = document.createElement('button'); b.textContent = label; b.style.cssText = `min-height:36px;padding:0 16px;border-radius:9px;border:1px solid #fff;font:inherit;cursor:pointer;background:${main ? '#fff' : 'transparent'};color:${main ? '#8e1717' : '#fff'}`; b.addEventListener('click', (e) => { if (e.isTrusted || cfg.test) f(); }); box.append(b); return b; };
    if (more) btn(T.send, false, more); btn(T.ok, true, () => { if (source) calm(source); hide(); }); root.append(box); document.documentElement.append(bar); if (cfg.test) bar.testRoot = root;
  }
  const hide = () => { if (bar) bar.remove(); bar = source = null; }, key = (e) => (e ? sum(e.textContent.trim().slice(0, 300)) : '');
  /* ───── przegląd strony ───── */
  /* pozostałe komunikatory: Slack, Teams, LinkedIn, Element, VK, OK, GG, Threema, Snapchat i własne strony */
  const WIDE = '[data-qa="message-text"],.p-rich_text_section,[data-tid="messageBodyContent"],[data-tid="chat-pane-message"],.msg-s-event-listitem__body,.mx_EventTile_body,[class*="ConvoMessage__text"],[class*="MessageText"],[class*="im-mess--text"],[class*="message-text"],[class*="message__text"],[class*="message-body"],[class*="msg_tx"],[class*="msg-body"],[class*="bubble"]', MINE = '.message-out,[class*="message-out"],.is-out,[class*="--own"],[class*="own-message"],[class*="outgoing"]';
  const seen = new WeakMap(), shown = new WeakSet(); let timer = 0, talk = false;
  function scan() {
    timer = 0; if (!style.isConnected) (document.head || document.documentElement).append(style);
    if (feed) for (const a of document.querySelectorAll('[role=article],article,div[aria-posinset],[data-pagelet^="FeedUnit"],[data-ad-rendering-role]')) {
      if (shown.has(a) || a.parentElement && a.parentElement.closest('[data-paker],[role=article],article')) continue; const s = (a.textContent || '').slice(0, 6000); if (seen.get(a) === s.length) continue; seen.set(a, s.length);
      const paid = sponsored(a), bad = post(s, paid), want = bad ? 'scam' : cfg.ads && paid ? 'ad' : ''; if (bad) a.setAttribute('data-paker-why', bad); if (want) a.setAttribute('data-paker', want); else a.removeAttribute('data-paker');
    }
    if (feed && cfg.ads) for (const h of document.querySelectorAll('[role=complementary] h3,[role=complementary] h2')) if (same(h.textContent)) { const b = h.closest('[role=complementary] > * > *') || h.parentElement; if (!shown.has(b)) b.setAttribute('data-paker', 'ad'); }
    if (source && (!source.isConnected || !source.getClientRects().length)) hide();
    if (cfg.chat) {
      const ranges = []; talk = false; let hit = null, kind = '';
      const parts = document.querySelectorAll('[role=main] [dir=auto],[role=dialog] [dir=auto],[role=row],[data-testid*="message"],[data-cy*="message"],.message,.bubble,[class*="messageContent"],[class*="message-in"]' + (cfg.wide ? ',' + WIDE : ''));
      for (const e of [...parts].slice(-400)) {
        if (e.closest('[contenteditable=true],textarea,[role=article],article,[role=navigation]') || !e.getClientRects().length) continue; const s = (e.textContent || '').trim(); if (!s || s.length > 1200 || (cfg.wide && e.querySelector(WIDE))) continue; if (BLIK.test(s)) talk = true;
        const m = e.closest(MINE) ? '' : message(s); if (m && !quiet.has(key(e))) { hit = e; kind = m; }
        if (e.querySelector('[dir=auto]')) continue; const w = document.createTreeWalker(e, 4); for (let n; (n = w.nextNode()) && ranges.length < 300; ) for (const x of n.data.matchAll(WORDS)) { const r = new Range(); r.setStart(n, x.index); r.setEnd(n, x.index + x[0].length); ranges.push(r); }
      }
      if (window.CSS && CSS.highlights) { if (ranges.length) CSS.highlights.set('paker-money', new Highlight(...ranges)); else CSS.highlights.delete('paker-money'); }
      if (hit && !(bar && bar.getAttribute('data-paker-bar') === 'code') && (!source || key(source) !== key(hit))) warn(kind, kind === 'shop' ? T.shop : (kind[0] === '!' && why[kind.slice(1)]) || T.ask, hit);
    }
  }
  const soon = () => { if (!timer) timer = setTimeout(scan, 350); };
  document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('[data-paker]'); if (a) { e.preventDefault(); e.stopImmediatePropagation(); a.removeAttribute('data-paker'); shown.add(a); } }, true);
  /* Sześć cyfr w rozmowie, w której pada słowo BLIK: zatrzymaj wysłanie i zapytaj. */
  if (cfg.chat) {
    let allowed = ''; const field = () => { const a = document.activeElement; return a && a.closest && a.closest('[contenteditable=true],textarea,input'); }, typed = (f) => (f ? f.value !== undefined && f.tagName !== 'DIV' ? f.value : f.innerText || f.textContent || '' : ''), code = (s) => (/(^|\D)\d{3}[ \-]?\d{3}(?!\d)/.test(s) ? s.trim() : '');
    let last = ''; document.addEventListener('input', () => { last = typed(field()); }, true);
    const stop = (e, s) => { if (!talk || !code(s) || s.trim() === allowed) return; e.preventDefault(); e.stopImmediatePropagation(); warn('code', T.code, null, () => { allowed = s.trim(); hide(); }); };
    window.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) stop(e, typed(field())); }, true);
    window.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button,[role=button]'); if (b && /wyślij|send|senden|envoyer|enviar|invia|verstuur|odeslat|odoslať|надіслати|отправить|gönder|发送/i.test([b.getAttribute('aria-label'), b.title, b.textContent.length < 20 ? b.textContent : '', b.dataset.testid].join(' '))) stop(e, last); }, true);
  }
  const go = () => { scan(); new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true, characterData: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true }); else go();
})
