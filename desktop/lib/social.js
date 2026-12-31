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
  const shop = /(^|\.)(olx|vinted|allegrolokalnie)\./.test(cfg.host), feed = /(^|\.)(facebook|instagram|threads)\.|^((www|mobile)\.)?(x|twitter)\./.test(cfg.host), adsOnly = /(^|\.)(linkedin|reddit|tiktok|pinterest)\./.test(cfg.host);
  function message(s) { // 'ask' = prośba o pieniądze lub kod, 'shop' = wyprowadzanie z serwisu
    if (s.length < 6 || s.length > 1200) return ''; if (shop && (MOVE.test(s) || PAY.test(s))) return 'shop'; const k = S && S.check(s, { trusted }); if (k) return '!' + k.kind;
    return (BLIK.test(s) && ASK.test(s)) || (MONEY.test(s) && URGENT.test(s)) || (PHONE.test(s) && (MONEY.test(s) || /napisz|whatsapp|zapisz/i.test(s))) || VOTE.test(s) || (CODE.test(s) && !/kod\w* (pocztow|rabatow|promoc|źród|zrod|kreskow|qr|błęd|bled)/i.test(s)) ? 'ask' : '';
  }
  /* wpis na tablicy: powód do pokazania albo '' */
  const post = (s, ad) => { if (scam(s)) return T.scam; const k = S && s.length > 40 && S.check(s, { trusted, ad: true }); return k && (ad || (k.level === 2 && /^(invest|job|prize|parcel|account|seed)$/.test(k.kind))) ? why[k.kind] + ' ' + why.show : ''; };
  const scam = (s) => { if (s.length < 60 || !inv.test(s)) return false; const n = pro.filter((r) => r.test(s)).length; return n >= 2 || (n > 0 && firm.test(s)); };
  /* ───── wpisy sponsorowane ─────
     Serwisy celowo utrudniają odczytanie słowa „Sponsorowane”: rysują je obrazkiem, mieszają litery, dokładają niewidoczne. Czytamy więc to, co naprawdę widać, i tylko w nagłówku wpisu,
     zawsze całe słowo – zwykły wpis ze słowem „reklama” w treści albo strona o nazwie „Ad” zostają. */
  const at = (d) => new RegExp('(^|\\.)(' + d + ')\\.').test(cfg.host), SITE = at('facebook') ? 'facebook' : at('instagram') ? 'instagram' : at('threads') ? 'threads' : at('x|twitter') ? 'x' : at('linkedin') ? 'linkedin' : at('reddit') ? 'reddit' : at('tiktok') ? 'tiktok' : at('pinterest') ? 'pinterest' : '';
  const LABEL = new Set('sponsorowane|sponsored|gesponsert|sponsorisé|sponsorisée|sponsorizzato|publicidad|patrocinado|gesponsord|sponzorováno|sponzorované|спонсорована|спонсоровано|реклама|sponsorlu|赞助内容|贊助|广告|ad|reklama|anzeige|werbung|publicité|pubblicità|publicidade|advertentie|reklam|promoted|promowane|treśćpromowana|promocionado|promovido|promosso|sponsorisé(e)|推广'.split('|'));
  const bare = (s) => String(s || '').normalize('NFC').replace(/[\ue000-\uf8ff\u{f0000}-\u{10fffd}\p{Cf}\s]+/gu, '').replace(/^[·•|]+|[·•|]+$/g, '').toLowerCase();
  const same = (s) => { if (!s || s.length > 200) return false; const t = bare(s); return LABEL.has(t) || (/[·•]/.test(t) && t.split(/[·•]/)[0].length > 6 && LABEL.has(t.split(/[·•]/)[0])); };
  const NAME = 'h1,h2,h3,h4,h5,h6,[role=heading],[data-ad-rendering-role=profile_name],[data-ad-rendering-role=story_message],[data-ad-rendering-role=title],[data-ad-rendering-role=description],[data-ad-rendering-role^=cta],[data-ad-preview],[data-mcomponent] [role=link],[data-testid=tweetText],[data-testid="User-Name"],[contenteditable=true]' + (SITE === 'instagram' || SITE === 'threads' ? ',a[href^="/"]' : '');
  const POST = { facebook: '[data-tracking-duration-id],.vertically-snappable,[role=feed]>div,[role=article],article,div[aria-posinset],[data-pagelet^="FeedUnit"]', instagram: 'article', threads: '[data-pressable-container=true]', x: '[data-testid=cellInnerDiv]', linkedin: '.feed-shared-update-v2,[data-urn],[data-is-sponsored],[data-sponsored-tracking-url],[componentkey*="urn:li:sponsoredContent"],[role=listitem],article', reddit: 'shreddit-ad-post,shreddit-comments-page-ad,shreddit-comment-tree-ad,shreddit-sidebar-ad,.promotedlink,[data-faceplate-tracking-context*=\'"promoted":true\']', tiktok: '[data-e2e=recommend-list-item-container],[class*=DivItemContainer],[class*=ArticleItemContainer]', pinterest: '[data-grid-item]' }[SITE] || '[role=article],article';
  /* znaki, których serwis sam używa dla reklam */
  const MARK = 'a[href*="/ads/about"],a[href*="ads%2Fabout"],a[href*="about/ads"],a[href*="/ads/ig_redirect"],[data-video-tracking*=\'"is_sponsored":1\'],[data-video-tracking*=\'"is_sponsored":true\'],[data-testid^="sponsored-story"],[data-ft*="sponsored_ad"],[data-testid$="-impression-pixel"],[data-is-sponsored]:not([data-is-sponsored=false]),[data-sponsored-tracking-url],[componentkey*="urn:li:sponsoredContent"],[data-e2e=ad-tag]';
  const box = (e) => e.getBoundingClientRect(), drawn = (r) => r.width > 0.5 && r.height > 0.5;
  function visible(e, root) { const own = getComputedStyle(e); if (own.visibility !== 'visible' || (parseFloat(own.fontSize) === 0 && !e.children.length)) return false; for (let x = e; x && x !== root.parentElement; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || +c.opacity === 0 || /inset\(50%|circle\(0|rect\(0(px)?,? 0(px)?,? 0(px)?,? 0/.test(c.clipPath + c.clip)) return false; } return true; }
  /* łańcuch <use href="#a"> → <svg id=a><use href="#b"> → … → <text> */
  function pictured(e, seen = new Set()) {
    if (e.nodeType === 3) return e.data; if (e.nodeType !== 1 || seen.size > 40) return '';
    if (e.localName === 'use') { const h = e.getAttribute('href') || e.getAttribute('xlink:href') || ''; if (h[0] !== '#' || seen.has(h)) return ''; seen.add(h); const x = document.getElementById(h.slice(1)); return x ? pictured(x, seen) : ''; }
    let t = ''; for (const c of e.childNodes) t += pictured(c, seen); return t;
  }
  /* litery w osobnych elementach: bez niewidocznych, w kolejności, w jakiej je widać */
  function unscrambled(e, all) {
    const b = box(e), rows = [], glyphs = [];
    for (const l of [...e.querySelectorAll('*')].slice(0, 160)) {
      if (l.children.length || !l.textContent.trim() || l.textContent.length > 8) continue; const c = getComputedStyle(l); if (c.position === 'absolute' || c.position === 'fixed' || (!all && !visible(l, e))) continue;
      const r = box(l); if (!all && (!drawn(r) || r.right < b.left - 1 || r.left > b.right + 1 || r.bottom < b.top + 1 || r.top > b.bottom - 1)) continue; glyphs.push({ t: l.textContent, x: r.left, y: r.top, o: +c.order || 0 });
    }
    if (glyphs.length < 2) return [];
    for (const g of glyphs) { const w = rows.find((x) => Math.abs(x[0].y - g.y) < 4); if (w) w.push(g); else rows.push([g]); }
    const out = all ? [] : rows.map((w) => w.sort((x, y) => x.x - y.x).map((g) => g.t).join('')); if (glyphs.some((g) => g.o)) out.push(glyphs.slice().sort((x, y) => x.o - y.o).map((g) => g.t).join('')); return out;
  }
  function sponsored(a, i) {
    if (SITE === 'reddit') return true; const top = box(a); if (top.height > 4000 || a.querySelector('[role=main],[role=feed],main')) return false; if (a.matches(MARK)) return true;
    for (const e of a.querySelectorAll(MARK)) if (!e.closest('[role=article] [role=article]')) return true;
    if (!drawn(top) || i > 1) return false; const limit = SITE === 'tiktok' || SITE === 'pinterest' || a.matches('.vertically-snappable') ? Infinity : top.top + Math.min(230, Math.max(115, top.height * 0.28)); let n = 0, deep = 0;
    for (const e of a.querySelectorAll('span,div,a,[aria-label],[aria-labelledby],svg')) {
      if (++n > 420) break; const by = e.getAttribute('aria-labelledby'), svg = e.localName === 'svg', text = svg ? '' : e.textContent, leaf = !e.children.length;
      const maybe = same(e.getAttribute('aria-label')) || by || (svg && e.querySelector('use,text')) || (leaf ? same(text) : e.children.length === 1 || e.children.length > 90 ? e.children.length === 1 && same(text) : text.length > 1 && text.length < 260);
      if (!maybe) continue; const r = box(e); if (!drawn(r) || r.top > limit || r.top < top.top - 6 || e.querySelector(NAME) || (e.closest(NAME) && a.contains(e.closest(NAME))) || !visible(e, a)) continue;
      if (same(e.getAttribute('aria-label'))) return true;
      if (by) for (const id of by.split(/\s+/)) { const x = id && document.getElementById(id); if (x && !x.closest(NAME) && (same(x.textContent) || same(x.getAttribute('aria-label')) || same(pictured(x)) || (x.children.length > 1 && unscrambled(x, true).some(same)))) return true; }
      if (svg) { if (same(pictured(e))) return true; continue; }
      if (leaf || e.children.length === 1) { if (same(text)) return true; continue; }
      if (same(text) || ([...e.children].filter((c) => c.textContent.length < 9).length > 3 && ++deep < 30 && unscrambled(e).some(same))) return true;
    }
    return false;
  }
  /* cały wpis: na telefonie to kilka sąsiednich wierszy z tym samym numerem */
  function whole(a) {
    if (SITE !== 'facebook') return [a]; const N = 'data-tracking-duration-id'; let r = a.closest('[' + N + ']'); if (!r || a.matches('.vertically-snappable')) return [a];
    while (r.parentElement && r.parentElement.getAttribute('data-type') !== 'vscroller') { const up = r.parentElement.closest('[' + N + ']'); if (!up) break; r = up; }
    const id = r.getAttribute(N), out = [r]; for (let x = r.previousElementSibling; x && x.getAttribute(N) === id; x = x.previousElementSibling) out.unshift(x); for (let x = r.nextElementSibling; x && x.getAttribute(N) === id; x = x.nextElementSibling) out.push(x); return out;
  }
  const HIDE = cfg.bar ? 'ad' : 'gone', drop = (e, v) => { e.setAttribute('data-paker', v); if (v === 'gone') for (const m of e.querySelectorAll('video,audio')) try { m.pause(); } catch { /* nie gra */ } };
  /* reklamy poza wpisami: prawa kolumna i kafelki w Marketplace */
  function extras() {
    for (const rail of document.querySelectorAll('[role=complementary]')) for (const h of rail.querySelectorAll('h2,h3,span')) {
      if (h.closest('[data-paker]') || h.textContent.length > 90 || !(same(h.textContent) || (h.children.length > 3 && unscrambled(h).some(same)))) continue; let e = h.closest('h2,h3') || h;
      while (e.parentElement && e.parentElement !== rail && !e.querySelector('a[target=_blank],a[href*="l.facebook.com"],a[rel*=nofollow]')) { const up = e.parentElement; if ([...up.querySelectorAll('h2,h3')].some((x) => !e.contains(x) && !same(x.textContent)) || up.querySelector('[role=navigation]')) break; e = up; }
      if (!shown.has(e)) drop(e, HIDE);
    }
    if (/^\/marketplace/.test(location.pathname)) for (const l of document.querySelectorAll('a[href*="/ads/about"]')) { if (l.closest('[data-paker]')) continue; let e = l; while (e.parentElement && e.parentElement.children.length < 4 && !e.matches('[role=main]')) e = e.parentElement; if (!e.matches('[role=main],body,html') && e.querySelectorAll('a[href*="/marketplace/item"]').length < 2 && !shown.has(e)) drop(e, HIDE); }
  }
  const q = (s) => '"' + s.replace(/["\\]/g, '\\$&') + '"', style = document.createElement('style');
  style.textContent = `[data-paker=gone]{height:0!important;min-height:0!important;max-height:0!important;margin:0!important;padding:0!important;border:0!important;overflow:hidden!important;visibility:hidden!important;pointer-events:none!important}[data-paker=gone] *{visibility:hidden!important}[data-paker=ad]>*{display:none!important}[data-paker=scam]>*{filter:blur(16px)!important;pointer-events:none!important;user-select:none!important}[data-paker=ad],[data-paker=scam]{cursor:pointer!important;min-height:44px}[data-paker-more]{display:none!important}[data-paker=ad]::before{content:${q('🛡 ' + T.ad)};display:block;margin:6px 0;padding:12px 16px;border-radius:10px;background:rgba(130,140,160,.18);color:inherit;font:600 14px/1.35 system-ui,sans-serif}[data-paker=scam]::before{content:"⚠ " attr(data-paker-why);display:block;position:relative;z-index:9;margin:6px;padding:14px 16px;border-radius:10px;background:#c62828;color:#fff;font:700 15px/1.4 system-ui,sans-serif}::highlight(paker-money){background-color:#ffd54f;color:#3a2500}`;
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
  const seen = new WeakMap(), shown = new WeakSet(); let timer = 0, retry = 0, talk = false;
  function scan() {
    timer = 0; if (!style.isConnected) (document.head || document.documentElement).append(style);
    if (feed || (adsOnly && cfg.ads)) {
      let again = false;
      for (const a of document.querySelectorAll(POST)) {
        const parts = whole(a); if (parts.length > 1 ? parts[0] !== a : SITE === 'facebook' && parts[0] !== a) continue; const up = a.parentElement && a.parentElement.closest('[data-paker]') || a.parentElement && a.parentElement.closest(POST); if (shown.has(a) || (up && !(SITE === 'linkedin' && a.matches(MARK)))) continue;
        /* etykieta bywa dorysowana później, więc każdy nowy wpis oglądamy kilka razy */
        const s = parts.map((x) => x.textContent || '').join(' ').slice(0, 6000), sig = parts.length + ':' + s.length, was = seen.get(a), now = Date.now(); if (was && was.sig === sig && (was.n > 4 || now - was.t < 900)) { if (was.n <= 4) again = true; if (was.want) for (const x of parts) if (!x.hasAttribute('data-paker')) drop(x, was.want); continue; }
        if (was && was.want && s.trim().length < 30) continue; /* serwis opróżnia wpisy poza ekranem */ const n = was && was.sig === sig ? was.n + 1 : 1; for (const x of parts) { x.removeAttribute('data-paker'); x.removeAttribute('data-paker-more'); }
        const paid = parts.some(sponsored), bad = feed ? post(s, paid) : '', want = cfg.ads && paid && (HIDE === 'gone' || !bad) ? HIDE : bad ? 'scam' : ''; seen.set(a, { sig, n: want ? 9 : n, t: now, want }); if (!want && n <= 4) again = true;
        if (bad) a.setAttribute('data-paker-why', bad); if (want) parts.forEach((x, i) => { drop(x, want); if (i && want === 'ad') x.setAttribute('data-paker-more', ''); });
      }
      if (cfg.ads && SITE === 'facebook') extras(); if (again && !retry) retry = setTimeout(() => { retry = 0; soon(); }, 1000);
    }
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
  document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('[data-paker]'); if (a) { e.preventDefault(); e.stopImmediatePropagation(); for (const x of whole(a)) { x.removeAttribute('data-paker'); x.removeAttribute('data-paker-more'); shown.add(x); } } }, true);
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
