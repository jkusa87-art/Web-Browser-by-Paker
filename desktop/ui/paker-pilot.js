/* Klawiatura telewizora – litery pod strzałkami pilota zamiast klawiatury systemowej, taka sama jak w szukaniu w Całe Twoje Wideo.
   Działa tylko na telewizorze (albo gdy ktoś chodzi po programie strzałkami): OK na polu tekstowym ją otwiera, Wstecz zamyka.
   Układ jak w telefonie: pasek z polskimi literami, cztery rzędy, emoji, przecinek, spacja, kropka i Enter. Przytrzymany OK pokazuje odmiany litery.
   Opcje (strzałka na początku paska): układ, przezroczystość i miejsce. Okno przesuwa się palcem albo myszą za pasek z tekstem, a pilotem przyciskiem ✥.
   Pole zostaje zaznaczone, a program dostaje zwykłe zdarzenia „input”, „change” i Enter, więc nic w nim nie trzeba zmieniać.
   Chiński zostaje przy klawiaturze systemowej (znaki wybiera się z listy). Pole albo stronę wyłącza data-klawiatura="off". */
(function () {
  'use strict';
  if (window.PakerKlawiatura || !window.addEventListener) return;
  var H = document.documentElement, UA = navigator.userAgent, D = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  /* spacja, wyczyść, szukaj, gotowe, dalej, układ, przezroczystość, miejsce, opcje */
  var TXT = { pl: 'Spacja|Wyczyść|Szukaj|Gotowe|Dalej|Układ|Przezroczystość|Miejsce|Opcje', en: 'Space|Clear|Search|Done|Next|Layout|Transparency|Position|Options', de: 'Leerzeichen|Leeren|Suchen|Fertig|Weiter|Layout|Transparenz|Position|Optionen', fr: 'Espace|Effacer|Rechercher|OK|Suivant|Disposition|Transparence|Position|Options', es: 'Espacio|Borrar|Buscar|Listo|Siguiente|Distribución|Transparencia|Posición|Opciones', it: 'Spazio|Cancella|Cerca|Fine|Avanti|Disposizione|Trasparenza|Posizione|Opzioni', pt: 'Espaço|Limpar|Pesquisar|Concluir|Seguinte|Disposição|Transparência|Posição|Opções', nl: 'Spatie|Wissen|Zoeken|Klaar|Volgende|Indeling|Doorzichtigheid|Plaats|Opties', cs: 'Mezera|Vymazat|Hledat|Hotovo|Další|Rozložení|Průhlednost|Umístění|Možnosti', sk: 'Medzera|Vymazať|Hľadať|Hotovo|Ďalej|Rozloženie|Priehľadnosť|Umiestnenie|Možnosti', uk: 'Пробіл|Очистити|Шукати|Готово|Далі|Розкладка|Прозорість|Розташування|Параметри', ru: 'Пробел|Очистить|Найти|Готово|Далее|Раскладка|Прозрачность|Расположение|Параметры', tr: 'Boşluk|Temizle|Ara|Bitti|İleri|Düzen|Saydamlık|Konum|Seçenekler' };
  var MORE = { pl: 'ąćęłńóśźż', de: 'äöüß', fr: 'àâæçéèêëîïôœùûüÿ', es: 'áéíñóúü¿¡', it: 'àèéìòù', pt: 'áâãàçéêíóôõú', nl: 'áéëïóöü', cs: 'áčďéěíňóřšťúůýž', sk: 'áäčďéíĺľňóôŕšťúýž', tr: 'çğıöşü' };
  var CYR = { ru: 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя', uk: 'абвгґдеєжзиіїйклмнопрстуфхцчшщьюя' };
  /* układ jak w telefonie: litery tam, gdzie zawsze, cyfry i znaki na osobnych stronach */
  var QWE = { '': 'qwertyuiop|asdfghjkl|zxcvbnm', de: 'qwertzuiop|asdfghjkl|yxcvbnm', fr: 'azertyuiop|qsdfghjklm|wxcvbn' }, CYQ = { ru: 'йцукенгшщзхъ|фывапролджэё|ячсмитьбю', uk: 'йцукенгшщзхї|фівапролджєґ|ячсмитьбю' }; QWE.cs = QWE.sk = QWE.de;
  var QNUM = '1234567890|@#$&_-()=%|"*\':/!?+', QSYM = '~`|^[]{}<>|€£§°;\\„”«»|–…¿¡•×÷';
  var EMO = '😀😂🙂😉😍😘😎🤔😢😭😡👍👎👏🙏💪👋🤝✌👌🎉🎂🎄🎁🌹🔥⭐✅❤', BRAND = 'Paker';
  /* odmiany po przytrzymaniu: znaki narodowe języka i interpunkcja pod kropką i przecinkiem */
  function kinds(c) { if (c === '.') return ',!?:;…'; if (c === ',') return ';:\'"-'; var m = MORE[lang()] || ''; return Array.from(m).filter(function (x) { return x !== c && ({ 'ł': 'l', 'ß': 's', 'æ': 'a', 'œ': 'o', 'ı': 'i', '¿': '?', '¡': '!' }[x] || x.normalize('NFD').charAt(0)) === c; }).join(''); }
  function addr(e) { return /^(url|email)$/.test(e.type) || /^(url|email)$/.test(e.getAttribute('data-kl')); }
  var ABC = "abcdefghijklmnopqrstuvwxyz-'", NUM = '1234567890@.,:/_-?!&=+#%()"\'', SYM = ';*$~^[]{}<>\\|`€£§°';
  var el = null, host = null, root = null, text = '', page = 'abc', up = 0, sel = null, dpad = false, swallow = false, self = false, undo = null, hand = 0, later = null, view = false, auto = 'bl', vars = null, held = false, mv = false;
  var set = { q: 1, a: 50, at: '', v: 2 }; try { var old = JSON.parse(localStorage.getItem('paker-klawiatura') || '{}'); set.q = old.v === 2 && old.q === 0 ? 0 : 1; /* od wersji 2 układ jak w telefonie jest domyślny */ if (old.a >= 0 && old.a <= 80) set.a = +old.a; if (/^([tb][lcr]|xy)$/.test(old.at)) set.at = old.at; if (Array.isArray(old.xy) && old.xy[0] >= 0 && old.xy[0] <= 1 && old.xy[1] >= 0 && old.xy[1] <= 1) set.xy = old.xy; else if (set.at === 'xy') set.at = ''; } catch (e) { /* brak pamięci */ }
  function keep() { try { localStorage.setItem('paker-klawiatura', JSON.stringify(set)); } catch (e) { /* brak pamięci */ } }

  function lang() { var l = ''; try { l = localStorage.getItem('paker-lang') || ''; } catch (e) { /* brak pamięci */ } l = (/^[a-z]{2}$/.test(l) ? l : H.lang || navigator.language || 'en').slice(0, 2).toLowerCase(); return l; }
  function tv() {
    if (window.PakerTv != null) return !!window.PakerTv;
    if (H.classList.contains('tv') || /Tizen|Web0S|webOS|Smart-?TV|\bTV\b|AFT[A-Z]|BRAVIA|CrKey/i.test(UA)) return true;
    return /Android/.test(UA) && (dpad || (!navigator.maxTouchPoints && !matchMedia('(any-pointer:coarse)').matches));
  }
  function field(e) {
    if (!e || !e.tagName || e.disabled || (e.readOnly && !e.hasAttribute('data-kl-ro')) || !/^(INPUT|TEXTAREA)$/.test(e.tagName)) return false;
    if (e.tagName === 'INPUT' && !/^(text|search|url|email|tel|number|password)$/.test(e.type)) return false;
    return lang() !== 'zh' && !e.closest('[data-klawiatura=off]');
  }
  /* Pole nie wywołuje klawiatury systemowej. Na czas zaznaczenia jest tylko do odczytu: inaczej telewizor uważa, że ktoś pisze, i jego klawiatura zabiera przycisk OK z pilota. */
  function quiet(e) { if (!e.hasAttribute('data-kl')) { e.setAttribute('data-kl', e.getAttribute('inputmode') || ''); e.setAttribute('inputmode', 'none'); } if (!e.readOnly) { e.setAttribute('data-kl-ro', ''); e.readOnly = true; } }
  function free(e) { if (e.hasAttribute && e.hasAttribute('data-kl-ro')) { e.removeAttribute('data-kl-ro'); e.readOnly = false; } }
  function loud(e) { free(e); if (e.hasAttribute && e.hasAttribute('data-kl')) { var m = e.getAttribute('data-kl'); if (m) e.setAttribute('inputmode', m); else e.removeAttribute('inputmode'); e.removeAttribute('data-kl'); } }

  /* ---------- pole ---------- */
  function live() { /* program potrafi narysować pole od nowa w czasie pisania */
    if (el && el.isConnected) return el;
    var a = document.activeElement, n = el && el.id && document.getElementById(el.id); el = field(n) ? n : field(a) ? a : null;
    if (el) { quiet(el); if (document.activeElement !== el) el.focus({ preventScroll: true }); } return el;
  }
  function put(v) {
    var e = live(); if (!e) { close(); return; } var max = e.maxLength; if (max > 0) v = Array.from(v).slice(0, max).join(''); text = v;
    Object.getOwnPropertyDescriptor(e.tagName === 'INPUT' ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype, 'value').set.call(e, v);
    var ev; try { ev = new InputEvent('input', { bubbles: true, inputType: 'insertText' }); } catch (x) { ev = new Event('input', { bubbles: true }); }
    e.dispatchEvent(ev); if (!el) return; e = live(); if (e && e.type !== 'number' && e.value !== text) text = e.value; line();
  }
  function type(c) { put(text + (up ? (lang() === 'tr' && c === 'i' ? 'İ' : c.length === 1 && c !== 'ß' ? c.toUpperCase() : c) : c)); if (up === 1) { up = 0; keys(); } }
  function fields(e) { var b = e.form || e.closest('[role=dialog],dialog,#dlg,.dlg,.modal,.mbox'); return b ? Array.from(b.querySelectorAll('input,textarea')).filter(function (x) { return field(x) && x.getClientRects().length; }) : [e]; }
  function following(e) { var l = fields(e); return l[l.indexOf(e) + 1] || null; }
  function searching(e) { return e.type === 'search' || e.getAttribute('enterkeyhint') === 'search' || /search|szuk|find|query/i.test([e.id, e.name, e.className, e.placeholder, e.getAttribute('role'), e.getAttribute('aria-label')].join(' ')) || /^q$/i.test(e.id || e.name || ''); }
  function done() {
    var e = live(), n = e && following(e); if (!e) { close(); return; } close();
    if (hand) { later = function () { finish(e, n); }; setTimeout(run, 400); } else finish(e, n); /* najpierw cofa się nasz krok w historii, dopiero potem program dostaje Enter */
  }
  function run() { var f = later; later = null; if (f) f(); }
  /* Formularz wysyła się jak po Enter. W okienkach pierwszy bywa „Anuluj” albo „Usuń”, więc tam wciskamy tylko przycisk, który na pewno zatwierdza. */
  function submit(f) {
    if (f.method !== 'dialog') { f.requestSubmit(); return; }
    var b = Array.from(f.elements).filter(function (x) { return x.type === 'submit' && !x.disabled && x.getClientRects().length; }), ok = b.filter(function (x) { return /^(ok|yes|save)$/i.test(x.value) || /(^|\s)(pri|primary)(\s|$)/.test(x.className); })[0] || (b.length === 1 ? b[0] : null); if (ok) f.requestSubmit(ok);
  }
  function finish(e, n) {
    e.dispatchEvent(new Event('change', { bubbles: true }));
    if (n) { quiet(n); n.focus(); if (window.PakerPilot && window.PakerPilot.active()) window.PakerPilot.focus(n); return; }
    if (e.tagName === 'TEXTAREA' || !e.isConnected) return;
    var o = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }; self = true;
    try { var go = e.dispatchEvent(new KeyboardEvent('keydown', o)); if (go) go = e.dispatchEvent(new KeyboardEvent('keypress', o)); e.dispatchEvent(new KeyboardEvent('keyup', o)); if (go && e.isConnected && e.form && e.form.requestSubmit && !(e.closest('dialog') && !e.closest('dialog').open)) submit(e.form); } finally { self = false; }
  }

  /* ---------- wygląd: osobne drzewo, żeby style programu nic nie psuły ---------- */
  var CSS = ':host{all:initial}*{box-sizing:border-box;font-family:Roboto,"Segoe UI",system-ui,sans-serif}.p{position:fixed;z-index:2147483600;width:max-content;max-width:98vw;padding:.9em;border-radius:1.2em;background:rgba(15,15,15,var(--a));color:#fff;box-shadow:0 0 0 1px rgba(255,255,255,.28),0 1em 3.5em rgba(0,0,0,calc(var(--a)*.75))}i,.q span{text-shadow:0 0 .2em #000,0 0 .45em #000,0 1px 2px #000}svg{filter:drop-shadow(0 0 2px #000)}'
    + '.q{display:flex;align-items:center;height:2.7em;width:0;min-width:100%;padding:0 1.1em;margin-bottom:.7em;border-radius:1.35em;background:rgba(24,24,24,var(--b));color:#d2d2d2;overflow:hidden;touch-action:none}.q span{font-size:1.15em;white-space:pre;flex:none;max-width:100%}.q.v{color:#fff}.q.v.r{justify-content:flex-end}.q.v span:after{content:"";display:inline-block;width:2px;height:1.1em;margin-left:3px;background:#ff7a1a;vertical-align:-.18em}'
    + '.g{display:flex;justify-content:space-between;gap:.7em}.l{display:grid;grid-template-columns:repeat(var(--n),2.9em);grid-auto-rows:2.6em;gap:.22em;align-content:start;min-height:11.06em}.s{display:grid;grid-auto-rows:2.6em;gap:.22em;align-content:start}.b{display:flex;gap:.5em;margin-top:.55em}'
    + 'button{border:0;margin:0;padding:0;border-radius:.6em;background:none;color:inherit;cursor:pointer;outline:0;display:grid;place-items:center}button i{font-style:normal;font-size:1.25em;font-weight:500}.s button,.b button,.o button{background:rgba(48,48,48,var(--b))}.s button{width:4em}.s i{font-size:.95em}.on{box-shadow:inset 0 0 0 2px #ff7a1a}.b button{flex:1;height:2.7em}.b .opt{flex:0 0 2.9em}.b i{font-size:.95em;white-space:nowrap}.b .go{background:#ff7a1a;color:#1b1206}.b .go i{font-weight:600;text-shadow:none}svg{width:1.5em;height:1.5em}'
    + '.t{--u:1.62em;flex-direction:column;gap:.36em;width:calc(var(--n)*var(--u) - .36em)}.r{display:flex;gap:.36em;justify-content:center}.r button{flex:none;font-size:1em;height:2.8em;background:rgba(42,42,42,var(--b));border-radius:.5em}.r i{font-size:1.5em;font-weight:400}.r .sm i{font-size:1.05em;white-space:nowrap}.r .sp{align-items:end;padding-bottom:.45em}.r .sp i{font-size:.72em;opacity:.7}.r .em i{font-size:1.35em;text-shadow:none}.r .dot{position:relative}.r .dot b{position:absolute;top:.35em;left:0;right:0;font-size:.72em;font-weight:400;opacity:.7;text-align:center}.r button.f{background:#fff;color:#0f0f0f}'
    + '.h{display:flex;align-items:center;height:2.3em;margin-bottom:.1em}.h button{flex:1 1 0;min-width:0;height:2.1em;font-size:1em}.h i{font-size:1.35em;font-weight:400}.h .w i{font-size:1em}.h .opt{flex:0 0 2.6em}.h .opt svg{width:1.2em;height:1.2em}.h .vr{background:rgba(70,70,70,var(--b))}.h button.f{background:#fff;color:#0f0f0f}.q{position:relative;padding-right:2.6em}.q svg{position:absolute;right:.8em;top:.85em;width:1em;height:1em;opacity:.7}.mv{outline:3px solid #ff7a1a;outline-offset:2px}'
    + '.o{display:grid;grid-template-columns:max-content auto;gap:.45em 1em;align-items:center;min-height:11.06em;width:100%}.o>span{font-size:.95em;text-shadow:0 0 .2em #000,0 0 .45em #000}.o div{display:flex;gap:.4em;align-items:center;justify-content:flex-end}.o button{height:2.5em;padding:0 .9em;min-width:2.9em}.o i{font-size:.95em}.o b{min-width:3.2em;text-align:center;font-weight:600;text-shadow:0 0 .2em #000,0 0 .45em #000}.o .w{display:grid;grid-template-columns:repeat(4,2.9em);justify-content:end}.o .w button{height:1.9em;padding:0}.o .w .mvb{grid-column:4;grid-row:1}'
    + 'button.f,.s button.f,.b button.f,.o button.f{background:#fff;color:#0f0f0f}button.f i{text-shadow:none}button.f svg{filter:none}';
  function node(tag, cls, into) { var n = document.createElement(tag); if (cls) n.className = cls; if (into) into.appendChild(n); return n; }
  function draw(d) { var N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'), p = document.createElementNS(N, 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1.8'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); s.appendChild(p); return s; }
  function key(into, id, label, cls) { var b = node('button', cls, into); b.type = 'button'; b.tabIndex = -1; b.setAttribute('data-k', id); if (typeof label === 'string') node('i', '', b).textContent = label; else b.appendChild(label); return b; }
  function pages() { return (CYR[lang()] ? ['cyr'] : []).concat(['abc', 'num', 'sym']); }
  function options(P, t) {
    var o = node('div', 'g', P), a = node('div', 'o', o), now = set.at || auto;
    node('span', '', a).textContent = t[5]; var b = node('div', '', a); key(b, 'q1', (CYR[lang()] ? CYQ : QWE)[lang()] ? (CYR[lang()] ? CYQ : QWE)[lang()].slice(0, 6).toUpperCase() : 'QWERTY', set.q ? 'on' : ''); key(b, 'q0', 'A–Z', set.q ? '' : 'on');
    node('span', '', a).textContent = t[6]; b = node('div', '', a); key(b, 'a-', '−'); node('b', '', b).textContent = set.a + '%'; key(b, 'a+', '+');
    node('span', '', a).textContent = t[7]; b = node('div', 'w', a); ['tl', 'tc', 'tr', 'bl', 'bc', 'br'].forEach(function (k) { key(b, 'p' + k, { tl: '↖', tc: '↑', tr: '↗', bl: '↙', bc: '↓', br: '↘' }[k], now === k ? 'on' : ''); }); key(b, 'mv', '✥', now === 'xy' ? 'on mvb' : 'mvb');
  }
  /* miejsce i przezroczystość okna; litery i zaznaczony klawisz zawsze zostają wyraźne */
  function place() {
    var p = root.querySelector('.p'), k = set.at || auto, a = 1 - set.a / 100, st = p.style; ['left', 'right', 'top', 'bottom', 'transform'].forEach(function (n) { st[n] = ''; });
    if (k === 'xy' && set.xy) { st.left = Math.max(0, innerWidth - p.offsetWidth) * set.xy[0] + 'px'; st.top = Math.max(0, innerHeight - p.offsetHeight) * set.xy[1] + 'px'; } else {
    st[k.charAt(0) === 't' ? 'top' : 'bottom'] = '.9em'; if (k.charAt(1) === 'c') { st.left = '50%'; st.transform = 'translateX(-50%)'; } else st[k.charAt(1) === 'l' ? 'left' : 'right'] = '.9em'; }
    st.setProperty('--a', a); st.setProperty('--b', Math.min(1, a + .12));
  }
  function keys() {
    var l = lang(), t = (TXT[l] || TXT.en).split('|'), P = root.querySelector('.p'), kept = sel && sel.getAttribute('data-k'), pl = pages(), nx = pl[(pl.indexOf(page) + 1) % pl.length], e = el;
    ['.h', '.g', '.b'].forEach(function (c) { var o = P.querySelector(c); if (o) o.remove(); });
    var gear = 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5M8 14.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5', back = 'M9 5h12v14H9l-6-7zM12.5 9.5l5 5M17.5 9.5l-5 5', shift = 'M12 4l8 8h-4.5v7h-7v-7H4z', label = page === 'more' ? (set.q ? '123' : 'abc') : { cyr: 'АБВ', abc: 'ABC', num: '123', sym: '{&=' }[nx], goes = following(e) ? t[4] : searching(e) ? t[2] : t[3];
    if (set.q && !view) { phone(P, l, t, label, goes, [gear, back, shift]); choose(kept); place(); return; }
    if (view) options(P, t); else {
      var g = node('div', 'g', P), L = node('div', 'l', g), S = node('div', 's', g); L.style.setProperty('--n', 7);
      Array.from(page === 'cyr' ? CYR[l] : page === 'num' ? NUM : page === 'sym' ? SYM : page === 'more' ? MORE[l] : ABC).forEach(function (c) { key(L, 'c' + c, up && c !== 'ß' ? c.toUpperCase() : c); });
      key(S, 'del', draw(back)); key(S, 'set', label);
      if (MORE[l] && page !== 'more') key(S, 'more', MORE[l].slice(0, 2)); if (page !== 'num' && page !== 'sym') key(S, 'up', draw(shift), up ? 'on' : '');
    }
    var B = node('div', 'b', P); key(B, 'opt', draw(view ? 'M5 12l5 5L20 7' : gear), 'opt').setAttribute('aria-label', t[8]);
    if (!view) { if (e.tagName === 'TEXTAREA') key(B, 'nl', '↵'); key(B, 'c ', t[0]); key(B, 'clr', t[1]); key(B, 'go', goes, 'go'); }
    choose(kept); place();
  }
  function choose(kept) {
    var all = list(); pick(all.filter(function (b) { return b.getAttribute('data-k').toLowerCase() === (kept || '').toLowerCase(); })[0] || (set.q && !view ? at('ca') || at('cф') || at('c1') || at('c~') || at('c😀') : null) || all[0]);
  }
  /* pasek i cztery rzędy jak w telefonie: litery z wcięciem, Shift i cofanie po bokach, emoji, długa spacja i Enter; szerokości w połówkach klawisza */
  function strip(P, l, t) {
    var h = node('div', 'h', P), web = addr(el), c = vars ? Array.from(vars.of) : web ? ['@', '.com', '.' + (/^(pl|de|fr|es|it|pt|nl|cs|sk|tr|ru)$/.test(l) ? (l === 'cs' ? 'cz' : l) : l === 'uk' ? 'ua' : 'net'), 'www.', '/', '-', '_'] : Array.from(MORE[l] || '-\'"?!:()');
    key(h, 'opt', draw('M6 15l6-6 6 6'), 'opt').setAttribute('aria-label', t[8]); c.forEach(function (x) { key(h, (vars ? 'v' : 'c') + x, up && x !== 'ß' && x.length === 1 ? x.toUpperCase() : x, (vars ? 'vr' : '') + (x.length > 1 ? ' w' : '')); });
  }
  function phone(P, l, t, label, goes, ico) {
    if (page === 'more') page = pages()[0]; strip(P, l, t);
    var g = node('div', 'g', P), W = CYR[l] ? 24 : 20, letters = page === 'abc' || page === 'cyr', emo = page === 'emo', E = Array.from(EMO), rows = emo ? [E.slice(0, 10), E.slice(10, 20), E.slice(20, 29)] : (page === 'cyr' ? CYQ[l] : page === 'num' ? QNUM : page === 'sym' ? QSYM.replace('`|^', '`¦^') : QWE[l] || QWE['']).split('|').map(function (r) { return Array.from(r.replace('¦', '|')); });
    g.className = 'g t'; g.style.setProperty('--n', W);
    function row(n) { var d = node('div', 'r', g); return function (id, lab, w, cls) { var b = key(d, id, lab, cls || ''); b.style.width = 'calc(' + w + ' * var(--u) - .36em)'; return b; }; }
    rows.forEach(function (r, i) {
      var put = row(i), side = Math.min((W - r.length * 2) / 2, 3), wide = Math.min(side, 2.6), gap = 'calc(' + (side - wide) + ' * var(--u))', b;
      if (i === 2 && !emo) { b = letters ? put('up', draw(ico[2]), wide, up ? 'on' : '') : put('set', label, wide, 'sm'); b.style.marginRight = gap; }
      r.forEach(function (c) { put('c' + c, up && c !== 'ß' ? c.toUpperCase() : c, 2, emo ? 'em' : ''); });
      if (i === 2) { b = put('del', draw(ico[1]), emo ? 2 : wide); if (!emo) b.style.marginLeft = gap; }
    });
    var put = row(3), area = el.tagName === 'TEXTAREA', first = pages()[0], b, plain = addr(el) || /^(password|number|tel)$/.test(el.type);
    if (letters) put('set', label, 2, 'sm'); else put('abc', first === 'cyr' ? 'АБВ' : 'abc', 2, 'sm');
    if (plain) put('c@', '@', 2); else put('emo', draw('M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M8.8 9.6v.4M15.2 9.6v.4M7.8 14c1 1.7 2.5 2.5 4.2 2.5s3.2-.8 4.2-2.5'), 2, emo ? 'on' : '');
    put('c,', ',', 2); b = put('c ', BRAND, W - 11 - (area ? 2 : 0), 'sp'); b.setAttribute('aria-label', t[0]); b = put('c.', '.', 2, 'dot'); node('b', '', b).textContent = ',!?'; if (area) put('nl', '↵', 2);
    put('go', draw(goes === t[2] ? 'M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M15.5 15.5L20.5 20.5' : goes === t[4] ? 'M4 12h15M13 6l6 6-6 6' : 'M4.5 13l5 4.5L20 6.5'), 3).setAttribute('aria-label', goes);
  }
  /* przytrzymany klawisz: jego odmiany pojawiają się na pasku i zastępują wpisany znak */
  function hold(b, typed) {
    var k = b.getAttribute('data-k'), c = k.slice(1).toLowerCase(), v = set.q && !view && k.charAt(0) === 'c' && c.length === 1 ? kinds(c) : ''; if (!v) return false;
    held = true; vars = { of: v, k: k, typed: typed }; keys(); pick(at('v' + Array.from(v)[0])); return true;
  }
  function variant(c) { var v = vars, was = v.typed ? Array.from(text) : null, big = was && was.length && was[was.length - 1] !== was[was.length - 1].toLowerCase(); vars = null; if (was) text = was.slice(0, -1).join(''); put(text + (big || up ? c.toUpperCase() : c)); if (up === 1) up = 0; keys(); pick(at(v.k)); }
  function line() {
    if (!root || !el) return; var q = root.querySelector('.q'), s = q.firstChild; s.textContent = text ? (el.type === 'password' ? text.replace(/[^]/g, '•') : text.replace(/\n/g, ' ↵ ')) : el.placeholder || el.getAttribute('aria-label') || '';
    q.className = 'q' + (text ? ' v' : ''); s.style.maxWidth = text ? 'none' : ''; if (text && s.offsetWidth > q.clientWidth - 40) q.className += ' r';
  }
  function list() { return Array.from(root.querySelectorAll('button')); }
  function pick(b) { if (!b) return; if (sel) sel.classList.remove('f'); sel = b; b.classList.add('f'); }
  function at(k) { return list().filter(function (b) { return b.getAttribute('data-k') === k; })[0]; }
  function spot(x, y) { var p = root.querySelector('.p'), w = innerWidth - p.offsetWidth, h = innerHeight - p.offsetHeight, f = function (v, m) { return m > 0 ? Math.max(0, Math.min(1, v / m)) : 0; }; set.at = 'xy'; set.xy = [f(x, w), f(y, h)]; }
  function still() { mv = false; root.querySelector('.p').classList.remove('mv'); keep(); keys(); pick(at('mv')); }
  function move(d) {
    if (mv) { var z = root.querySelector('.p').getBoundingClientRect(), n = innerHeight * .04; spot(z.left + d[0] * n, z.top + d[1] * n); place(); return; }
    var r = sel.getBoundingClientRect(), win = null, low = 1e9;
    list().forEach(function (b) {
      if (b === sel) return; var q = b.getBoundingClientRect(), gap, side;
      if (d[0]) { gap = d[0] > 0 ? q.left - r.right : r.left - q.right; side = Math.abs(q.top + q.bottom - r.top - r.bottom) / 2; if (side > r.height * .6) return; }
      else { gap = d[1] > 0 ? q.top - r.bottom : r.top - q.bottom; side = Math.max(0, Math.max(q.left, r.left) - Math.min(q.right, r.right)) + Math.abs(q.left + q.right - r.left - r.right) * .05; }
      if (gap < -4) return; var c = Math.max(0, gap) * 3 + side; if (c < low) { low = c; win = b; }
    });
    pick(win);
  }
  var since = 0;
  function press(b, rep) {
    var k = b.getAttribute('data-k'); if (held && rep) return; held = false; if (!rep) since = Date.now(); else if (k !== 'del') { if (Date.now() - since > 450) hold(b, true); return; }
    if (k.charAt(0) === 'v') { variant(k.slice(1)); return; } if (vars) { vars = null; if (k !== 'opt') { keys(); b = at(k) || b; pick(b); } }
    if (k.charAt(0) === 'c' && k !== 'clr') type(k.slice(1)); else if (k === 'del') put(Array.from(text).slice(0, -1).join('')); else if (k === 'clr') put(''); else if (k === 'nl') put(text + '\n');
    else if (k === 'up') { up = (up + 1) % 3; keys(); } else if (k === 'abc') { page = pages()[0]; keys(); } else if (k === 'more') { if (page === 'more') { page = pages()[0]; keys(); } else { page = 'more'; keys(); pick(list()[0]); } } else if (k === 'set') { var p = pages(); page = page === 'more' ? (set.q ? 'num' : 'abc') : p[(p.indexOf(page) + 1) % p.length]; keys(); } else if (k === 'go') done();
    else if (k === 'emo') { page = page === 'emo' ? pages()[0] : 'emo'; up = 0; keys(); }
    else if (k === 'mv') { mv = true; root.querySelector('.p').classList.add('mv'); }
    else if (k === 'opt') { view = !view; keys(); if (!view) pick(at('opt')); } else if (k === 'q0' || k === 'q1') { set.q = +k.charAt(1); if (page === 'emo') page = pages()[0]; keep(); keys(); }
    else if (k === 'a-' || k === 'a+') { set.a = Math.max(0, Math.min(80, set.a + (k === 'a+' ? 10 : -10))); keep(); keys(); } else if (/^p[tb][lcr]$/.test(k)) { set.at = k.slice(1); keep(); place(); keys(); }
  }

  /* ---------- otwieranie i Wstecz ---------- */
  function open(e) {
    if (el) return; el = e; quiet(e); text = e.value; up = 0; sel = null; view = false; vars = null; held = mv = false; auto = 'bl'; var m = e.getAttribute('data-kl');
    page = /^(number|tel)$/.test(e.type) || /^(numeric|decimal|tel)$/.test(m) ? 'num' : pages()[0]; if (page === 'cyr' && (/^(url|email|password)$/.test(e.type) || /^(url|email)$/.test(m))) page = 'abc';
    host = node('div'); host.setAttribute('data-keys', ''); host.setAttribute('data-klawiatura', 'okno'); root = host.attachShadow({ mode: 'open' });
    try { var s = new CSSStyleSheet(); s.replaceSync(CSS); root.adoptedStyleSheets = [s]; } catch (x) { node('style', '', root).textContent = CSS; }
    var p = node('div', 'p', root); p.setAttribute('role', 'dialog'); p.style.fontSize = Math.max(11, Math.min(innerHeight / 540, innerWidth / 760) * 16) + 'px'; var qq = node('div', 'q', p); node('span', '', qq); qq.appendChild(draw('M12 3v18M3 12h18M9.5 5.5L12 3l2.5 2.5M9.5 18.5L12 21l2.5-2.5M5.5 9.5L3 12l2.5 2.5M18.5 9.5L21 12l-2.5 2.5'));
    var over = e.closest('dialog[open]'); (over || document.fullscreenElement || document.body).appendChild(host); keys(); line();
    /* z lewej, a gdy zasłoniłaby pole – z prawej; miejsce wybrane w opcjach ma pierwszeństwo */
    var r = e.getBoundingClientRect(), k = p.getBoundingClientRect(); if (r.bottom > k.top && r.left < k.width && r.right < innerWidth - k.width) auto = 'br'; place(); slide(p);
    p.addEventListener('mousedown', function (v) { v.preventDefault(); }); p.addEventListener('click', function (v) { var b = v.target.closest('button'); v.stopPropagation(); if (mv) { still(); return; } if (long) { long = false; return; } if (b) { pick(b); press(b); } });
    var tm = 0, long = false; p.addEventListener('pointerdown', function (v) { var b = v.target.closest('button'); long = false; clearTimeout(tm); if (b) tm = setTimeout(function () { if (el && hold(b, false)) { held = false; long = true; } }, 500); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { p.addEventListener(n, function () { clearTimeout(tm); }); });
    undo = back(); tell(true);
  }
  /* myszą, palcem albo kulką: przeciągnięcie za pasek z tekstem przenosi okno dokładnie tam, gdzie je puszczono */
  function slide(p) {
    var q = p.querySelector('.q'), from = null; q.addEventListener('pointerdown', function (v) { from = [v.clientX, v.clientY]; try { q.setPointerCapture(v.pointerId); } catch (x) { /* stara przeglądarka */ } });
    q.addEventListener('pointermove', function (v) { if (from) p.style.translate = (v.clientX - from[0]) + 'px ' + (v.clientY - from[1]) + 'px'; });
    q.addEventListener('pointercancel', function () { from = null; p.style.translate = ''; });
    q.addEventListener('pointerup', function (v) { if (!from) return; var far = Math.abs(v.clientX - from[0]) + Math.abs(v.clientY - from[1]) > 20, r = p.getBoundingClientRect(); from = null; p.style.translate = ''; if (far) { spot(r.left, r.top); keep(); keys(); } });
  }
  /* program, który sam obsługuje strzałki (np. kulka w przeglądarce), oddaje je na ten czas klawiaturze */
  function tell(on) { var e; try { e = new CustomEvent('paker-klawiatura', { detail: on }); } catch (x) { return; } window.dispatchEvent(e); }
  function esc() { if (mv) still(); else if (vars) { var k = vars.k; vars = null; keys(); pick(at(k)); } else if (view) { view = false; keys(); pick(at('opt')); } else close(); }
  function close(popped) { if (!el) return; var u = undo; el = undo = sel = null; if (host) host.remove(); host = root = null; if (u) u(popped); tell(false); }
  /* Programy pytają stronę, czy „Wstecz” coś zamknęło (pakerBack, tvBack i podobne). Gdy strona nie ma takiej funkcji, dokładamy krok w historii. */
  function back() {
    var was = [], known = !!window.PakerKlawiaturaWstecz; /* program sam ją zamyka przyciskiem Wstecz */
    function wrap(o, n, make) { var had = Object.prototype.hasOwnProperty.call(o, n), old = o[n], mine = make(old); try { o[n] = mine; } catch (x) { return; } if (o[n] === mine) was.push(function () { if (o[n] !== mine) return; if (had) o[n] = old; else try { delete o[n]; } catch (x) { o[n] = undefined; } }); }
    function shut() { if (mv || vars || view) esc(); else close(); return true; }
    ['pakerBack', 'tvBack'].forEach(function (n) { if (typeof window[n] === 'function') known = true; wrap(window, n, function () { return shut; }); });
    ['PakerPhone', 'PakerKeys'].forEach(function (n) { if (window[n] && typeof window[n].back === 'function') { known = true; wrap(window[n], 'back', function () { return shut; }); } });
    ['IPTV', 'Radio'].forEach(function (n) { if (window[n] && typeof window[n].key === 'function') { known = true; wrap(window[n], 'key', function (old) { return function (k) { if (k === 'back') { shut(); return 'ok'; } return old.apply(this, arguments); }; }); } });
    var step = false; if (!known) try { history.pushState(history.state, ''); step = true; } catch (x) { /* strona bez historii */ }
    return function (popped) { was.forEach(function (f) { f(); }); if (step && !popped) { hand++; history.back(); setTimeout(function () { hand = 0; }, 1000); } };
  }
  window.addEventListener('popstate', function (e) { if (hand) { hand--; e.stopImmediatePropagation(); setTimeout(run, 0); } else if (el) { e.stopImmediatePropagation(); close(true); } }, true);

  function ok(e) { return e.key === 'Enter' || e.key === 'Select' || e.key === 'Accept' || e.keyCode === 13; }
  function stop(e) { e.preventDefault(); e.stopImmediatePropagation(); }
  window.addEventListener('keydown', function (e) {
    if (self) return; var a = document.activeElement;
    if (el) {
      if (!live()) { close(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (D[e.key]) { stop(e); move(D[e.key]); } else if (ok(e)) { stop(e); swallow = true; if (mv) { if (!e.repeat) still(); } else press(sel, e.repeat); }
      else if (/^(Escape|GoBack|BrowserBack)$/.test(e.key)) { stop(e); esc(); } else if (e.key === 'Backspace') { stop(e); put(Array.from(text).slice(0, -1).join('')); } else if (Array.from(e.key).length === 1) { stop(e); put(text + e.key); }
      return;
    }
    if (D[e.key] && !field(a)) dpad = true; else if (e.key && (e.key.length === 1 || /^(Backspace|Delete|Process|Unidentified)$/.test(e.key) && e.keyCode !== 13) && field(a)) { a.setAttribute('data-kl-hand', ''); free(a); return; } /* prawdziwa klawiatura */
    if (ok(e) && !e.repeat && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && field(a) && !a.hasAttribute('data-kl-hand') && tv()) { stop(e); swallow = true; open(a); }
  }, true);
  /* kliknięcie pola kulką z pilota albo myszą */
  window.addEventListener('click', function (e) { var t = e.target; if (self || !field(t) || t === el || !tv()) return; if (el) close(); t.focus({ preventScroll: true }); open(t); }, true);
  ['keypress', 'keyup'].forEach(function (n) { window.addEventListener(n, function (e) { if (self) return; if (swallow && ok(e)) { if (n === 'keyup') swallow = false; stop(e); } else if (el && !e.ctrlKey) stop(e); }, true); });
  window.addEventListener('focusin', function (e) { if (field(e.target) && tv() && !e.target.hasAttribute('data-kl-hand')) quiet(e.target); }, true);
  window.addEventListener('focusout', function (e) { if (e.target.removeAttribute) e.target.removeAttribute('data-kl-hand'); var t = e.target; setTimeout(function () { if (t !== el && t !== document.activeElement && t.hasAttribute) free(t); if (el && !document.hidden && live() && document.activeElement !== el && field(document.activeElement)) close(); }, 60); }, true);
  window.addEventListener('touchstart', function () { dpad = false; var a = document.activeElement; if (field(a) && !tv()) loud(a); }, { passive: true, capture: true });
  window.PakerKlawiatura = { open: function (e) { if (field(e)) { e.focus(); open(e); } }, close: function () { close(); }, /* klawisz pilota prosto z programu: up, down, left, right, ok */ key: function (k, rep) { if (!el || !live()) return false; var d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[k]; if (d) move(d); else if (k === 'ok') { if (mv) still(); else press(sel, rep); } else return false; return true; }, get active() { return !!el; }, /* true w „popstate”: cofa się klawiatura, a nie program */ get busy() { return !!el || hand > 0; } };
})();
/* Pilot telewizora – wspólna obsługa dla programów Paker na Androidzie (Android TV, przystawki, klawiatura).
   Strzałki przechodzą do najbliższego przycisku, OK go naciska, a pomarańczowa ramka pokazuje, gdzie jesteś.
   Źródło: jkusa87-art.github.io/wspolne/paker-pilot.js; do programów trafia wewnątrz paker-ads.js (scripts/pilot.py).
   Strona, która sama używa strzałek (gry), ustawia data-pilot="after": wtedy pilot działa tylko tam, gdzie ona klawisza nie obsłużyła.
   Kartka książki, dokumentu albo zdjęcie dostaje data-strona: góra i dół ją przewijają, a lewo i prawo zostają dla programu (następna strona).
   Program z własną obsługą pilota wyłącza moduł klasą „tv” albo atrybutem data-pilot="off" na <html>. */
(function () {
  'use strict';
  if (window.PakerPilot || !/Android|Tizen|Web0S|webOS|Smart-?TV|\bTV\b|AFT[A-Z]|BRAVIA|CrKey|PakerPilot/i.test(navigator.userAgent)) return;
  var H = document.documentElement, KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  var SEL = 'a[href],button,input:not([type=hidden]),select,textarea,summary,label[for],[tabindex]:not([tabindex="-1"]),[role=button],[role=link],[role=tab],[role=option],[role=menuitem],[role=switch],[role=checkbox],[onclick],[data-strona],[data-okno]';
  var on = false, last = null, at = null;
  function off() { return !!window.PakerPilotHold || H.classList.contains('tv') || H.getAttribute('data-pilot') === 'off'; }
  function css() {
    if (css.done || window.PakerPilotCss) return; css.done = true; /* w przeglądarce styl dodaje rozszerzenie */
    var t = 'html.paker-pilot :focus{outline:3px solid #f97316!important;outline-offset:2px!important;box-shadow:0 0 0 2px #fff,0 0 0 9px rgba(249,115,22,.35)!important}html.paker-pilot [data-strona]:focus,html.paker-pilot [data-okno]:focus{outline-offset:-3px!important;box-shadow:none!important}html.paker-pilot{scroll-padding:70px 0}';
    try { var s = new CSSStyleSheet(); s.replaceSync(t); document.adoptedStyleSheets = document.adoptedStyleSheets.concat([s]); }
    catch (e) { var st = document.createElement('style'); st.textContent = t; (document.head || H).appendChild(st); }
  }
  function box(e) { return e.getBoundingClientRect(); }
  function shown(e, r) { if (r.width < 6 || r.height < 6 || e.disabled || e.getAttribute('aria-hidden') === 'true') return false; var c = getComputedStyle(e); return c.visibility !== 'hidden' && c.display !== 'none' && c.pointerEvents !== 'none'; }
  /* czy element jest na wierzchu: okno dialogowe zasłania to, co pod nim */
  function onTop(e, r) {
    var x = Math.min(Math.max((r.left + r.right) / 2, 1), innerWidth - 2), y = Math.min(Math.max((r.top + r.bottom) / 2, 1), innerHeight - 2);
    var pts = [[x, y], [Math.max(1, r.left + 5), Math.max(1, r.top + 5)], [Math.min(innerWidth - 2, r.right - 5), Math.min(innerHeight - 2, r.bottom - 5)]];
    for (var i = 0; i < pts.length; i++) { var h = document.elementFromPoint(pts[i][0], pts[i][1]); if (h && (e === h || e.contains(h) || (h.contains(e) && h.tagName === 'LABEL'))) return true; }
    return false;
  }
  function scroller(e) { for (var p = e.parentElement; p && p !== document.body && p !== H; p = p.parentElement) { var c = getComputedStyle(p); if ((/auto|scroll/.test(c.overflowY) && p.scrollHeight > p.clientHeight + 4) || (/auto|scroll/.test(c.overflowX) && p.scrollWidth > p.clientWidth + 4)) return p; } return null; }
  function inView(r) { return r.bottom > 4 && r.top < innerHeight - 4 && r.right > 4 && r.left < innerWidth - 4; }
  function usable(e, r) {
    var s = scroller(e), v = inView(r);
    if (v && s) { var b = box(s); v = r.bottom > b.top + 4 && r.top < b.bottom - 4 && r.right > b.left + 4 && r.left < b.right - 4; }
    if (v) return onTop(e, r);
    /* poza ekranem: tylko to, do czego da się przewinąć, i nie pod otwartym oknem */
    if (s) { var q = box(s); return inView(q) && onTop(s, q); }
    if (document.scrollingElement.scrollHeight <= innerHeight + 4) return false;
    var mid = document.elementFromPoint(innerWidth / 2, innerHeight / 2); for (; mid && mid !== document.body && mid !== H; mid = mid.parentElement) if (getComputedStyle(mid).position === 'fixed') return false;
    return true;
  }
  function list() {
    var out = [], seen = new Set(), all = document.querySelectorAll(SEL), i;
    function add(e) { if (seen.has(e)) return; seen.add(e); if (e.hasAttribute('tabindex') && !e.matches('a,button,input,select,textarea,summary,[role],[data-strona],[data-okno],[onclick]') && e.querySelector('button,a[href],input:not([type=file]):not([type=hidden]),[tabindex]')) return; /* pojemnik na przyciski */ if (e.hasAttribute('data-strona') && hasButton(e)) return; var r = box(e); if (shown(e, r)) out.push({ e: e, r: r }); }
    for (i = 0; i < all.length; i++) { var e = all[i]; if (e.tagName === 'LABEL') { var f = document.getElementById(e.htmlFor); if (f && box(f).width >= 6) continue; } add(e); }
    if (window.PakerPilotFrames) document.querySelectorAll('iframe').forEach(function (f) { if (f.offsetWidth > 120 && f.offsetHeight > 60) add(f); }); /* ramki z naszym pilotem w środku */
    /* klikalne kafelki bez roli: poznajemy po kursorze */
    var any = document.body.getElementsByTagName('*'); if (any.length < 2500) for (i = 0; i < any.length; i++) { var x = any[i]; if (seen.has(x) || !x.offsetWidth || x.closest('a[href],button,select,label,svg,summary')) continue; if (getComputedStyle(x).cursor === 'pointer' && getComputedStyle(x.parentElement).cursor !== 'pointer') add(x); }
    return out;
  }
  /* pole tekstowe: strzałki przechodzą przez nie bez klawiatury ekranowej, otwiera ją dopiero OK */
  var field = null, mode = null;
  function quiet(e) { loud(); field = e; mode = e.getAttribute('inputmode'); e.setAttribute('inputmode', 'none'); e.addEventListener('blur', loud, { once: true }); }
  function loud() { if (!field) return; field.removeEventListener('blur', loud); if (mode === null) field.removeAttribute('inputmode'); else field.setAttribute('inputmode', mode); field = null; }
  function hasButton(e) { var b = e.querySelectorAll('button'); for (var i = 0; i < b.length; i++) if (b[i].offsetWidth) return true; return false; }
  function focus(e) {
    if (!e.matches('a[href],button,input,select,textarea,summary,[tabindex],iframe')) e.setAttribute('tabindex', '-1');
    if (typing(e) && !e.isContentEditable && document.activeElement !== e) quiet(e);
    e.focus({ preventScroll: true }); last = e;
    var r = box(e); if (r.height < innerHeight * .8) e.scrollIntoView({ block: r.top < 100 || r.bottom > innerHeight - 100 ? 'center' : 'nearest', inline: 'nearest' }); /* nie pod przyklejoną belką */ at = box(e);
    if (e.hasAttribute('data-okno') && window.PakerPilotEdge) window.PakerPilotEdge('okno'); /* w tym miejscu leży druga strona (np. serwis z muzyką) */
  }
  function best(from, d, items) {
    var win = null, low = Infinity, cx = (from.left + from.right) / 2, cy = (from.top + from.bottom) / 2;
    for (var i = 0; i < items.length; i++) {
      var r = items[i].r, e = items[i].e; if (e === document.activeElement) continue;
      var main, side, over;
      if (d[0]) { main = d[0] > 0 ? r.left - from.right : from.left - r.right; if (d[0] > 0 ? (r.left + r.right) / 2 <= cx + 2 : (r.left + r.right) / 2 >= cx - 2) continue; over = Math.min(r.bottom, from.bottom) - Math.max(r.top, from.top); side = Math.abs((r.top + r.bottom) / 2 - cy); }
      else { main = d[1] > 0 ? r.top - from.bottom : from.top - r.bottom; if (d[1] > 0 ? (r.top + r.bottom) / 2 <= cy + 2 : (r.top + r.bottom) / 2 >= cy - 2) continue; over = Math.min(r.right, from.right) - Math.max(r.left, from.left); side = Math.abs((r.left + r.right) / 2 - cx); }
      /* przycisk w przycisku, np. trzy kropki w wierszu z plikiem */
      if (d[0] && document.activeElement && (document.activeElement.contains(e) || e.contains(document.activeElement))) { main = 0; over = 1; side = 0; }
      if (main < -Math.max(12, (d[0] ? Math.min(r.width, from.right - from.left) : Math.min(r.height, from.bottom - from.top)) * .6)) continue;
      if (d[0] && over <= 0) { if (side > 260) continue; side *= 4; }
      var cost = Math.max(0, main) * 1.5 + (over > 0 ? side * .07 : side * 2 + 40);
      if (cost < low && usable(e, r)) { low = cost; win = e; }
    }
    return win;
  }
  function start(items) {
    var pick = document.querySelector('[autofocus],[aria-selected=true],[aria-current],[aria-pressed=true]'); if (pick) { var p = box(pick); if (shown(pick, p) && inView(p) && onTop(pick, p) && pick.matches(SEL)) return pick; }
    items = items.filter(function (o) { return inView(o.r) && usable(o.e, o.r); }); items.sort(function (a, b) { return a.r.top - b.r.top || a.r.left - b.r.left; }); var m = document.querySelector('main,[role=main]'), inside = m ? items.filter(function (o) { return m.contains(o.e); }) : []; if (inside.length) items = inside; /* najpierw treść, nie górna belka */ return items.length ? items[0].e : null;
  }
  function typing(e) { return e && (e.tagName === 'TEXTAREA' || e.isContentEditable || (e.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|reset|file|color|image|range)$/i.test(e.type))); }
  /* klawisz należy do pola: przesuwa kursor albo suwak */
  function caret(a, d) {
    if (a && a.tagName === 'INPUT' && a.type === 'range' && d[0]) return true;
    if (!typing(a)) return false;
    if (a.isContentEditable || a.tagName === 'TEXTAREA') return !edge(a, d);
    var n = null; try { n = a.selectionStart; } catch (e) { /* liczba, data */ }
    return !!(d[0] && n !== null && a.value && !(d[0] < 0 ? n === 0 : n === a.value.length));
  }
  /* strona serwisu w oknie programu, film na pełnym ekranie: w bok przewija o 10 s, OK zatrzymuje */
  function film(ev) {
    var f = window.PakerPilotSite && document.fullscreenElement, v = f && (f.tagName === 'VIDEO' ? f : f.querySelector('video')); if (!v) return false;
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') v.currentTime += ev.key === 'ArrowLeft' ? -10 : 10; else if (ev.key === 'Enter' && !ev.repeat) { if (v.paused) v.play(); else v.pause(); } else return false;
    ev.preventDefault(); ev.stopImmediatePropagation(); return true;
  }
  /* z pola tekstowego wychodzi się dopiero z pierwszego albo ostatniego wiersza */
  function edge(a, d) {
    if (a.tagName === 'TEXTAREA') { var t = a.value, n = a.selectionStart; if (!t) return true; return d[0] ? (d[0] < 0 ? n === 0 : n === t.length) : d[1] < 0 ? t.lastIndexOf('\n', n - 1) < 0 && n < 80 : t.indexOf('\n', n) < 0 && t.length - n < 80; }
    if (!a.textContent) return true; var g = getSelection(); if (!g.rangeCount) return true; var r = g.getRangeAt(0), b = box(a), c = r.getClientRects()[0] || (r.startContainer.nodeType === 1 ? box(r.startContainer) : null); if (!c || d[0]) return false;
    var pad = 40; return d[1] < 0 ? a.scrollTop < 4 && c.top - b.top < pad : a.scrollTop + a.clientHeight >= a.scrollHeight - 4 && b.bottom - c.bottom < pad + 60;
  }
  function scrollBy(d) { var s = last && last.isConnected && scroller(last); (s || document.scrollingElement).scrollBy({ left: d[0] * innerWidth * .5, top: d[1] * innerHeight * .5 }); }
  function wake() { if (!on) { on = true; css(); H.classList.add('paker-pilot'); } }
  function after() { return H.getAttribute('data-pilot') === 'after'; }
  window.addEventListener('keydown', function (ev) { if (!after()) key(ev); }, true);
  window.addEventListener('keydown', function (ev) { if (after() && !ev.defaultPrevented) key(ev); });
  function key(ev) {
    if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey || film(ev) || off()) return; var d = KEYS[ev.key], a = document.activeElement;
    if (!d) {
      if (ev.key !== 'Enter' || !a || a === document.body) return; wake();
      if (a === field) { ev.preventDefault(); ev.stopImmediatePropagation(); loud(); a.blur(); a.focus({ preventScroll: true }); return; }
      if (a.tagName === 'INPUT' && /^(checkbox|radio)$/i.test(a.type)) { ev.preventDefault(); ev.stopPropagation(); a.click(); }
      else if (!a.matches('a[href],button,input,select,textarea,summary,[data-strona]') && a.tagName !== 'IFRAME') { ev.preventDefault(); ev.stopPropagation(); if (!ev.repeat) a.click(); }
      return;
    }
    if (a && a.closest && a.closest('[data-keys]')) return;
    if (a && a.hasAttribute && a.hasAttribute('data-strona') && !hasButton(a)) {
      if (d[0]) return; var s = a.scrollHeight > a.clientHeight + 4 ? a : scroller(a) || document.scrollingElement;
      if (d[1] > 0 ? s.scrollTop + s.clientHeight < s.scrollHeight - 4 : s.scrollTop > 4) { ev.preventDefault(); ev.stopImmediatePropagation(); s.scrollBy({ top: d[1] * s.clientHeight * .6, behavior: 'smooth' }); return; }
    }
    if (caret(a, d)) return;
    if (go(d, a)) { ev.preventDefault(); ev.stopImmediatePropagation(); }
    else if (d[1]) { ev.preventDefault(); scrollBy(d); } /* w bok bez celu: klawisz dostaje program, np. następna strona listy */
  }
  /* przejście w bok albo w pionie; false = nie ma dokąd. Program z dwoma oknami (strona w stronie) podaje PakerPilotEdge i przejmuje klawisz na krawędzi */
  function go(d, a) {
    wake(); var items = list(), to = null;
    if (a && a !== document.body && a !== H && (a.tagName !== 'IFRAME' || window.PakerPilotFrames)) to = best(box(a), d, items);
    else if (at) { /* zaznaczony element zniknął po odświeżeniu listy: wracamy w to samo miejsce */ to = near(items); var m = !to && last && !last.isConnected && document.querySelector('main,[role=main]'); if (m) to = start(items.filter(function (o) { return m.contains(o.e); })); /* nowa zawartość, np. inny folder: od początku listy */ if (!to) to = best(at, d, items); }
    else to = start(items);
    if (to) { focus(to); return true; }
    var out = window.PakerPilotEdge; return !!(out && !canScroll(d) && out(d[0] ? (d[0] > 0 ? 'right' : 'left') : d[1] > 0 ? 'down' : 'up'));
  }
  function canScroll(d) { if (!d[1]) return false; var s = (last && last.isConnected && scroller(last)) || document.scrollingElement; return d[1] > 0 ? s.scrollTop + s.clientHeight < s.scrollHeight - 4 : s.scrollTop > 4; }
  function near(items) { var win = null, low = 90; for (var i = 0; i < items.length; i++) { var r = items[i].r, g = Math.abs(r.left - at.left) + Math.abs(r.top - at.top); if (g < low && usable(items[i].e, r)) { low = g; win = items[i].e; } } return win; }
  /* po przebudowaniu widoku ramka zostaje w tym samym miejscu */
  var wait = 0; new MutationObserver(function () { if (!on || wait || off()) return; wait = setTimeout(function () { wait = 0; var a = document.activeElement; if (at && last && (!a || a === document.body) && !last.isConnected) { var e = near(list()); if (e) focus(e); } }, 140); }).observe(H, { childList: true, subtree: true });
  window.addEventListener('focusin', function (e) { if (on && e.target !== document.body && e.target.getBoundingClientRect) { last = e.target; at = box(last); } }, true);
  window.addEventListener('touchstart', function () { on = false; H.classList.remove('paker-pilot'); }, { passive: true, capture: true });
  window.PakerPilot = { move: function (key) { var d = KEYS[key]; if (caret(document.activeElement, d)) return null; if (go(d, document.activeElement)) return true; if (canScroll(d)) { scrollBy(d); return true; } return false; }, focus: function (e) { if (e && !off()) { wake(); focus(e); } }, active: function () { return on; } };
})();
