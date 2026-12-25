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
