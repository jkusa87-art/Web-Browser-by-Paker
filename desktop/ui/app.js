'use strict';
const $ = (id) => document.getElementById(id), S = window.STATE = { tabs: [], cfg: { off: [], perms: [] }, engines: {}, downloads: [], update: '' };
const I = {
  back: 'M15 5l-7 7 7 7', fwd: 'M9 5l7 7-7 7', rel: 'M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7', stop: 'M6 6l12 12M18 6L6 18', home: 'M4 11l8-7 8 7M6 10v10h12V10', plus: 'M12 5v14M5 12h14', x: 'M7 7l10 10M17 7L7 17',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.9L12 17l-5.3 2.7 1-5.9L3.500 9.700l5.900-.9z', shield: 'M12 3l7.500 3v5.500c0 4.700-3.200 8-7.500 9.500-4.300-1.500-7.500-4.800-7.500-9.500V6z', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', open: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 6.800-1', find: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l5 5', dl: 'M12 4v11M7 11l5 5 5-5M5 20h14', menu: 'M5 7h14M5 12h14M5 17h14', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3.500 2', win: 'M4 5h16v14H4zM4 9h16', mask: 'M3 10c3-2 6-2 9 0 3-2 6-2 9 0 0 5-2 7-4.500 7S13 15 12 15s-2 2-4.500 2S3 15 3 10', print: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z', pdf: 'M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', code: 'M8 7l-5 5 5 5M16 7l5 5-5 5', sound: 'M4 9.500v5h4l5 4v-13l-5 4zM16.500 9a4 4 0 0 1 0 6', mute: 'M4 9.500v5h4l5 4v-13l-5 4zM17 10l4 4M21 10l-4 4', folder: 'M3 6h6l2 2h10v11H3z', bin: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', pause: 'M9 6v12M15 6v12', play: 'M8 5l11 7-11 7z', globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', warn: 'M12 4l9 16H3zM12 10v4M12 17v.1', undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', gift: 'M12 4v12M7 9l5-5 5 5M5 20h14' };
const svg = (n) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', I[n]); s.append(p); return s; };
const el = window.el = (tag, a = {}, kids = []) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(a)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (['checked', 'selected', 'disabled', 'value', 'hidden'].includes(k)) e[k] = v; else if (v !== undefined && v !== false) e.setAttribute(k, v); } e.append(...[].concat(kids).filter((x) => x !== null && x !== undefined && x !== false)); return e; };
const label = (b, text, icon) => { b.title = text; b.setAttribute('aria-label', text); if (icon) { const old = b.querySelector('svg'); if (old) old.replaceWith(svg(icon)); else b.prepend(svg(icon)); } };
const act = () => S.tabs.find((t) => t.id === S.active) || {}, host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const PAGES = { home: ['Nowa karta', 'home'], bookmarks: ['Zakładki', 'star'], history: ['Historia', 'clock'], downloads: ['Pobrane', 'dl'] };
const pic = (src, alt = 'globe') => { if (!src) return svg(alt); const i = el('img', { src, alt: '' }); i.onerror = () => i.replaceWith(svg(alt)); return i; };

/* ───── nakładki: gdy coś jest otwarte nad stroną, interfejs wychodzi przed kartę ───── */
let wasOver = false;
function over() { const on = !!document.getElementById('paker-set') || ['sugg', 'pop', 'ask'].some((x) => !$(x).hidden); if (on !== wasOver) { wasOver = on; app.call('over', on); if (!on && document.activeElement !== $('url')) app.call('page'); } }
new MutationObserver(over).observe(document.body, { childList: true }); for (const x of ['sugg', 'pop', 'ask']) new MutationObserver(over).observe($(x), { attributes: true, attributeFilter: ['hidden'] });
function rect() { const r = $('view').getBoundingClientRect(); app.call('rect', { x: r.x, y: r.y, width: r.width, height: r.height }); }
new ResizeObserver(rect).observe($('view')); addEventListener('resize', rect);
let popFor = null; function closePop() { $('pop').hidden = true; popFor = null; }
function openPop(btn, kids) { if (popFor === btn) return closePop(); const p = $('pop'); p.replaceChildren(...kids); p.hidden = false; popFor = btn; const r = btn.getBoundingClientRect(); p.style.top = r.bottom + 6 + 'px'; p.style.left = Math.max(8, Math.min(innerWidth - p.offsetWidth - 8, r.right - p.offsetWidth)) + 'px'; const f = p.querySelector('button:not(:disabled),input'); if (f) f.focus({ focusVisible: false }); }
addEventListener('mousedown', (e) => { if (popFor && !$('pop').contains(e.target) && !popFor.contains(e.target)) closePop(); if (!$('sugg').hidden && !$('sugg').contains(e.target) && !$('addr').contains(e.target)) $('sugg').hidden = true; }, true);
addEventListener('blur', () => { closePop(); $('sugg').hidden = true; });
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (popFor) closePop(); else if (!$('find').hidden) closeFind(); } if (popFor && /^Arrow(Up|Down)$/.test(e.key)) { const b = [...$('pop').querySelectorAll('button:not(:disabled)')], i = b.indexOf(document.activeElement); (b[(i + (e.key === 'ArrowDown' ? 1 : b.length - 1)) % b.length] || b[0]).focus(); e.preventDefault(); } });
let toastT; const toast = window.toast = (text) => { const t = $('toast'); t.textContent = text; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600); };

/* ───── pytania ───── */
const queue = []; let asking = false;
window.askUser = (o) => new Promise((done) => { queue.push({ o, done }); next(); });
function next() {
  if (asking || !queue.length) return; asking = true; const { o, done } = queue.shift(), user = o.login && el('input', { placeholder: T('Użytkownik'), autocomplete: 'off' }), pass = o.login && el('input', { type: 'password', placeholder: T('Hasło'), autocomplete: 'off' });
  const end = (v) => { document.removeEventListener('keydown', esc, true); $('ask').hidden = true; $('ask').replaceChildren(); asking = false; done(v); next(); }, esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); end(null); } };
  $('ask').replaceChildren(el('form', { role: 'dialog', 'aria-modal': 'true', onsubmit: (e) => { e.preventDefault(); end(o.login ? { user: user.value, pass: pass.value } : true); } }, [el('p', {}, o.text), user, pass, el('div', { class: 'btns' }, [el('button', { type: 'button', class: 'btn', onclick: () => end(false) }, o.no), el('button', { type: 'submit', class: 'btn main' }, o.yes)])]));
  $('ask').hidden = false; document.addEventListener('keydown', esc, true); (user || $('ask').querySelector('.btn')).focus();
}

/* ───── karty ───── */
let drag = null;
function drawTabs() {
  const box = $('tabs'), narrow = (box.clientWidth - 60) / S.tabs.length < 90;
  const kids = S.tabs.map((t, i) => {
    const name = t.page ? T(PAGES[t.page][0]) : t.title || host(t.url) || t.url || T('Nowa karta');
    const ico = t.loading ? el('span', { class: 'ph spin' }) : t.page ? svg(PAGES[t.page][1]) : pic(t.icon); if (ico.tagName === 'svg') ico.setAttribute('class', 'ph');
    const e = el('div', { class: 'tab' + (t.id === S.active ? ' on' : '') + (narrow ? ' narrow' : ''), role: 'tab', tabindex: 0, 'aria-selected': String(t.id === S.active), title: name, draggable: 'true',
      onmousedown: (ev) => { if (ev.button === 0 && !ev.target.closest('button')) app.call('select', t.id); if (ev.button === 1) ev.preventDefault(); }, onauxclick: (ev) => { if (ev.button === 1) app.call('close', t.id); }, onkeydown: (ev) => { if (ev.key === 'Enter' && ev.target === e) app.call('select', t.id); if (ev.key === 'Delete') app.call('close', t.id); },
      oncontextmenu: (ev) => { ev.preventDefault(); tabMenu(e, t); }, ondragstart: (ev) => { drag = t.id; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', t.url); }, ondragend: () => { drag = null; drawTabs(); }, ondragover: (ev) => { if (drag) { ev.preventDefault(); e.classList.add('drop'); } }, ondragleave: () => e.classList.remove('drop'), ondrop: (ev) => { ev.preventDefault(); if (drag && drag !== t.id) app.call('move', drag, i); } },
    [ico, el('span', { class: 't' }, name), (t.audible || t.muted) && el('button', { title: T(t.muted ? 'Włącz dźwięk karty' : 'Wycisz kartę'), 'aria-label': T(t.muted ? 'Włącz dźwięk karty' : 'Wycisz kartę'), onclick: () => app.call('mute', t.id) }, svg(t.muted ? 'mute' : 'sound')), el('button', { class: 'x', title: T('Zamknij kartę') + ' (Ctrl+W)', 'aria-label': T('Zamknij kartę'), onclick: () => app.call('close', t.id) }, svg('x'))]);
    return e;
  });
  box.replaceChildren(...kids, el('button', { id: 'add', title: T('Nowa karta') + ' (Ctrl+T)', 'aria-label': T('Nowa karta'), onclick: () => app.call('new') }, svg('plus')));
}
const mi = (icon, text, f, key, off) => el('button', { type: 'button', class: 'mi', disabled: !!off, onclick: () => { closePop(); f(); } }, [svg(icon), el('span', {}, text), key && el('kbd', {}, key)]);
function tabMenu(e, t) { closePop(); openPop(e, [mi('plus', T('Nowa karta'), () => app.call('new'), 'Ctrl+T'), mi('win', T('Duplikuj kartę'), () => app.call('copy', t.id)), mi(t.muted ? 'sound' : 'mute', T(t.muted ? 'Włącz dźwięk karty' : 'Wycisz kartę'), () => app.call('mute', t.id)), el('hr'), mi('x', T('Zamknij kartę'), () => app.call('close', t.id), 'Ctrl+W'), mi('x', T('Zamknij inne karty'), () => app.call('others', t.id), '', S.tabs.length < 2), mi('undo', T('Przywróć zamkniętą kartę'), () => app.call('reopen'), 'Ctrl+Shift+T', !S.canReopen)]); }

/* ───── pasek adresu ───── */
let typed = false, sel = -1, sugg = [], seq = 0;
const nice = (u) => { if (!u) return ''; try { return decodeURI(u).replace(/[\s\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, encodeURIComponent).replace(/^https:\/\/(www\.)?/, '').replace(/^([^/?#]+)\/$/, '$1'); } catch { return u; } };
function drawBar() {
  const t = act(), web = !t.page && /^https?:/.test(t.url || ''), sec = /^https:/.test(t.url || '') && !(t.error && t.error.kind === 'cert');
  $('back').disabled = !t.back; $('fwd').disabled = !t.forward; $('rel').disabled = !!t.page; label($('rel'), T(t.loading ? 'Zatrzymaj' : 'Odśwież') + (t.loading ? '' : ' (F5)'), t.loading ? 'stop' : 'rel');
  if (!typed) $('url').value = document.activeElement === $('url') ? t.url || '' : nice(t.url);
  $('lock').className = web ? (sec ? 'ok' : 'bad') : ''; label($('lock'), web ? T(sec ? 'Połączenie szyfrowane' : 'Połączenie nieszyfrowane – nie wpisuj tu haseł') : T('Szukaj'), web ? (sec ? 'lock' : 'open') : 'find');
  $('star').hidden = !web; $('star').className = 'in' + (t.marked ? ' on fill' : ''); label($('star'), T(t.marked ? 'Usuń z zakładek' : 'Dodaj do zakładek') + ' (Ctrl+D)', 'star');
  $('shield').hidden = !web; $('shield').className = 'in' + (!S.adblock || t.off ? ' off' : ''); label($('shield'), T('Blokada reklam'), 'shield'); $('shield').lastElementChild.textContent = S.adblock && !t.off && t.blocked ? (t.blocked > 999 ? '999+' : t.blocked) : '';
  $('zoom').hidden = !t.zoom || t.zoom === 100 || !!t.page; $('zoom').textContent = t.zoom + '%';
}
$('url').addEventListener('focus', () => { typed = false; $('url').value = act().url || ''; setTimeout(() => $('url').select(), 0); });
$('url').addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== $('url')) { typed = false; $('sugg').hidden = true; drawBar(); } }, 120));
$('url').addEventListener('input', async () => { typed = true; sel = -1; const n = ++seq, q = $('url').value, r = await app.call('suggest', q); if (n !== seq || document.activeElement !== $('url')) return; sugg = r || []; drawSugg(q); });
function drawSugg(q) { const s = $('sugg'); if (!q.trim()) { s.hidden = true; return; } const r = $('addr').getBoundingClientRect(); s.style.left = r.left + 'px'; s.style.top = r.bottom + 5 + 'px'; s.style.width = r.width + 'px'; s.replaceChildren(...sugg.map((x, i) => el('button', { type: 'button', class: 'mi' + (i === sel ? ' sel' : ''), tabindex: -1, onmousedown: (e) => { e.preventDefault(); goTo(x.url); } }, [pic(x.icon, x.star ? 'star' : 'clock'), el('span', {}, x.title), el('small', {}, nice(x.url))])), el('button', { type: 'button', class: 'mi' + (sel === sugg.length ? ' sel' : ''), tabindex: -1, onmousedown: (e) => { e.preventDefault(); goTo('? ' + q); } }, [svg('find'), el('span', {}, T('Wyszukaj „{n}”', { n: q }))])); s.hidden = false; }
$('url').addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('sugg').hidden) { $('sugg').hidden = true; return; } typed = false; $('url').value = act().url || ''; $('url').select(); } if (!$('sugg').hidden && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); const n = sugg.length + 1; sel = e.key === 'ArrowDown' ? (sel + 1) % n : (sel + n) % n - (sel < 0 ? 0 : 1); if (sel < 0) sel = n - 1; drawSugg($('url').value); } });
function goTo(s) { typed = false; seq++; $('sugg').hidden = true; $('url').blur(); if (s.trim()) app.call('go', s); }
$('addr').addEventListener('submit', (e) => { e.preventDefault(); const q = $('url').value; goTo(sel >= 0 && !$('sugg').hidden ? (sel < sugg.length ? sugg[sel].url : '? ' + q) : q); sel = -1; });
$('lock').onclick = () => { if (!act().page) toast($('lock').title); $('url').focus(); }; $('zoom').onclick = () => app.call('zoom', 0);
$('back').onclick = () => app.call('back'); $('fwd').onclick = () => app.call('forward'); $('rel').onclick = () => app.call(act().loading ? 'stop' : 'reload'); $('hom').onclick = () => app.call('show', 'home'); $('star').onclick = () => app.call('mark'); $('dl').onclick = () => app.call('show', 'downloads');
$('shield').onclick = () => { const t = act(), h = host(t.url), i = el('input', { type: 'checkbox', role: 'switch', checked: S.adblock && !t.off, disabled: !S.adblock, onchange: async () => { S.cfg = await app.call('site', h, i.checked); closePop(); } }); openPop($('shield'), [el('div', { class: 'sh' }, [el('h3', {}, T('Blokada reklam')), el('p', { class: 'big' }, T('Zablokowane na tej stronie: {n}', { n: t.blocked || 0 })), el('label', { class: 'sw' }, [el('span', {}, [T('Blokuj na tej stronie'), el('br'), el('small', {}, h)]), i]), el('p', {}, T('Coś nie działa na stronie? Wyłącz blokadę tylko dla niej.'))])]); };
$('menu').onclick = () => { const t = act(), page = !!t.page || !!t.error; openPop($('menu'), [
  S.update && mi('gift', T('Jest nowa wersja: {n}', { n: S.update }), () => app.call('open', 'https://pakersoft.com/?app=web-browser')), S.update && el('hr'),
  mi('plus', T('Nowa karta'), () => app.call('new'), 'Ctrl+T'), mi('win', T('Nowe okno'), () => app.call('window', false), 'Ctrl+N'), mi('mask', T('Okno prywatne'), () => app.call('window', true), 'Ctrl+Shift+N'), el('hr'),
  mi('star', T('Zakładki'), () => app.call('show', 'bookmarks'), 'Ctrl+B'), mi('clock', T('Historia'), () => app.call('show', 'history'), 'Ctrl+H'), mi('dl', T('Pobrane'), () => app.call('show', 'downloads'), 'Ctrl+J'), el('hr'),
  el('div', { class: 'zr' }, [el('span', {}, T('Powiększenie')), el('button', { type: 'button', class: 'ic', 'aria-label': '−', disabled: page, onclick: () => app.call('zoom', -1) }, '−'), el('b', { id: 'zv' }, (t.zoom || 100) + '%'), el('button', { type: 'button', class: 'ic', 'aria-label': '+', disabled: page, onclick: () => app.call('zoom', 1) }, '+')]),
  mi('find', T('Znajdź na stronie'), openFind, 'Ctrl+F', page), mi('print', T('Drukuj'), () => app.call('print'), 'Ctrl+P', page), mi('pdf', T('Zapisz stronę jako PDF'), () => app.call('pdf'), '', page), mi('full', T('Pełny ekran'), () => app.call('full'), 'F11'), mi('code', T('Narzędzia dla programistów'), () => app.call('devtools'), 'F12', page)].filter(Boolean)); };

/* ───── szukanie na stronie ───── */
let first = true; function openFind() { if (act().page) return; app.call('focus'); $('find').hidden = false; first = true; $('fq').focus(); $('fq').select(); } function closeFind() { $('find').hidden = true; $('fn').textContent = ''; app.call('find', ''); app.call('page'); }
const findGo = (fwd) => { app.call('find', $('fq').value, { forward: fwd, first }); first = false; }; $('fq').oninput = () => { first = true; $('fn').textContent = ''; findGo(true); }; $('find').onsubmit = (e) => { e.preventDefault(); findGo(true); }; $('fp').onclick = () => findGo(false); $('fc').onclick = closeFind;

/* ───── strony programu: startowa, zakładki, historia, pobrane, błędy ───── */
let shown = '', more = { m: false, t: false };
const tile = (x) => el('button', { type: 'button', class: 'tile', title: x.url, onclick: () => app.call('go', x.url), onauxclick: (e) => { if (e.button === 1) app.call('open', x.url); } }, [pic(x.icon), el('span', {}, x.title)]);
async function drawPage(force) {
  const t = act(), key = t.id + ':' + (t.page || ''); $('page').hidden = !t.page; if (!t.page) { shown = ''; return; } if (key === shown && !force) return; shown = key; const p = $('page');
  if (t.page === 'home') {
    const d = await app.call('home'); if (shown !== key) return; const q = el('input', { placeholder: T('Szukaj albo wpisz adres'), 'aria-label': T('Szukaj albo wpisz adres'), autocomplete: 'off', spellcheck: 'false' });
    const part = (title, list, k) => list.length ? [el('h2', {}, title), el('div', { class: 'tiles' }, (more[k] ? list : list.slice(0, 3)).map(tile)), list.length > 3 && el('button', { type: 'button', class: 'more', onclick: () => { more[k] = !more[k]; drawPage(true); } }, T(more[k] ? 'Pokaż mniej' : 'Pokaż więcej'))] : [];
    p.replaceChildren(el('div', { class: 'home' }, [el('img', { class: 'logo', src: 'anim.webp', alt: '' }), PRIVATE && el('h1', {}, T('Tryb prywatny')), el('form', { onsubmit: (e) => { e.preventDefault(); if (q.value.trim()) app.call('go', q.value); } }, [q, el('button', { class: 'btn main' }, T('Szukaj'))]), PRIVATE ? el('p', { class: 'pm' }, T('Historia, pliki cookie i dane stron znikną po zamknięciu tego okna. Pobrane pliki i dodane zakładki zostaną. Tryb prywatny nie ukrywa Cię przed stronami ani dostawcą internetu.')) : d.blocked > 0 && el('p', { class: 'cnt' }, T('Zablokowane reklamy i skrypty śledzące: {n}', { n: d.blocked.toLocaleString(LANG) })), ...part(T('Zakładki'), d.marks, 'm'), ...part(T('Najczęściej odwiedzane'), d.top, 't')])); return;
  }
  if (t.page === 'downloads') return drawDownloads(true);
  const his = t.page === 'history', q = el('input', { type: 'search', placeholder: T('Szukaj'), 'aria-label': T('Szukaj'), oninput: () => fill() }), box = el('div', { class: 'list' });
  const fill = async () => { const v = q.value.toLowerCase(), list = his ? await app.call('history', v) : (await app.call('bookmarks')).filter((x) => (x.title + x.url).toLowerCase().includes(v)); let day = ''; box.replaceChildren(...(list.length ? list.flatMap((x) => { const d = his ? new Date(x.t).toLocaleDateString(LANG, { weekday: 'long', day: 'numeric', month: 'long' }) : ''; const h = d !== day ? el('h2', {}, d) : null; day = d; return [h, el('div', { class: 'row' }, [pic(x.icon), el('button', { type: 'button', class: 'm', onclick: () => app.call('go', x.url), onauxclick: (e) => { if (e.button === 1) app.call('open', x.url); } }, [el('b', {}, x.title), el('small', {}, (his ? new Date(x.t).toLocaleTimeString(LANG, { hour: '2-digit', minute: '2-digit' }) + ' · ' : '') + nice(x.url))]), el('button', { type: 'button', class: 'ic', title: T('Usuń'), 'aria-label': T('Usuń') + ' ' + x.title, onclick: async () => { await app.call(his ? 'forget' : 'unmark', x.url, x.t); fill(); } }, svg('bin'))])].filter(Boolean); }) : [el('p', { class: 'empty' }, T('Tu jeszcze nic nie ma'))])); };
  p.replaceChildren(el('div', { class: 'list' }, [el('div', { class: 'lh' }, [el('h1', {}, T(PAGES[t.page][0])), q, his && el('button', { type: 'button', class: 'btn', onclick: async () => { if (await askUser({ text: T('Usunąć całą historię? Tego nie można cofnąć.'), yes: T('Wyczyść'), no: T('Anuluj') })) { await app.call('clear', 'history'); fill(); } } }, T('Wyczyść historię'))]), box])); fill();
}
window.refreshPage = () => drawPage(true);
const mb = (n) => (n > 1e9 ? (n / 1e9).toFixed(2) + ' GB' : n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round((n || 0) / 1e3)) + ' kB');
function drawDownloads() {
  $('dl').classList.toggle('busy', S.downloads.some((d) => d.state === 'progress')); if (act().page !== 'downloads') return; const b = (icon, text, a, d) => el('button', { type: 'button', class: 'ic', title: T(text), 'aria-label': T(text) + ' ' + d.name, onclick: () => app.call('download', a, d.id) }, svg(icon));
  $('page').replaceChildren(el('div', { class: 'list' }, [el('div', { class: 'lh' }, el('h1', {}, T('Pobrane'))), ...(S.downloads.length ? S.downloads.map((d) => { const live = ['progress', 'paused', 'interrupted'].includes(d.state); return el('div', { class: 'row' }, [svg('dl'), el('button', { type: 'button', class: 'm', disabled: d.state !== 'done', onclick: () => app.call('download', 'open', d.id) }, [el('b', {}, d.name), live && el('progress', d.size ? { max: d.size, value: d.got } : {}), el('small', {}, (live && d.size ? mb(d.got) + ' / ' + mb(d.size) : d.state === 'failed' ? T('Przerwane') : mb(d.got)) + (d.host ? ' · ' + d.host : ''))]), ...(live ? [d.state === 'progress' ? b('pause', 'Wstrzymaj', 'pause', d) : b('play', 'Wznów', 'resume', d), b('x', 'Anuluj', 'cancel', d)] : [d.state === 'done' && b('folder', 'Pokaż w folderze', 'folder', d), b('bin', 'Usuń', 'remove', d)])]); }) : [el('p', { class: 'empty' }, T('Tu jeszcze nic nie ma'))])]));
}
function drawError() {
  const t = act(), e = !t.page && t.error, k = e && e.kind; $('err').hidden = !e; if (!e) return; const tx = { load: ['Nie można otworzyć strony', 'Sprawdź adres i połączenie z internetem.'], cert: ['Połączenie z tą stroną nie jest bezpieczne', 'Certyfikat strony jest nieprawidłowy. Ktoś może podszywać się pod tę stronę.'], danger: ['Uwaga: ta strona może wyłudzać dane', 'Adres jest na liście ostrzeżeń CERT Polska. Nie podawaj tu haseł, kodów BLIK ani danych karty.'], crash: ['Strona przestała działać', ''] }[k];
  const home = (c) => el('button', { type: 'button', class: 'btn' + c, onclick: () => app.call('show', 'home') }, T('Wróć na stronę startową'));
  $('err').replaceChildren(el('div', { class: 'er ' + k }, [el('div', { class: 'sig' }, svg('warn')), el('h1', {}, T(tx[0])), tx[1] && el('p', {}, T(tx[1])), el('code', {}, host(e.url) + (e.code && k !== 'danger' ? ' · ' + e.code : '')), el('div', { class: 'btns' }, k === 'danger' ? [el('button', { type: 'button', class: 'btn', onclick: () => app.call('proceed') }, T('Otwórz mimo to')), home(' main')] : [home(''), el('button', { type: 'button', class: 'btn main', onclick: () => app.call('reload') }, T('Spróbuj ponownie'))])]));
}

/* ───── całość ───── */
function draw() { document.documentElement.classList.toggle('full', !!S.full); if (!drag) drawTabs(); drawBar(); drawPage(); drawError(); if (popFor === $('menu') && $('zv')) $('zv').textContent = (act().zoom || 100) + '%'; }
function texts() {
  document.documentElement.lang = LANG; $('name').textContent = PakerI18n.APP[LANG]; $('tag').textContent = PRIVATE ? T('Tryb prywatny') : T('internet bez natrętnych reklam'); document.title = PakerI18n.APP[LANG];
  label($('back'), T('Wstecz') + ' (Alt+←)', 'back'); label($('fwd'), T('Dalej') + ' (Alt+→)', 'fwd'); label($('hom'), T('Strona startowa'), 'home'); label($('dl'), T('Pobrane') + ' (Ctrl+J)', 'dl'); label($('menu'), T('Menu'), 'menu'); label($('fp'), T('Wstecz'), 'up'); label($('fx'), T('Dalej'), 'down'); label($('fc'), T('Zamknij'), 'x');
  $('url').placeholder = T('Szukaj albo wpisz adres'); $('url').setAttribute('aria-label', T('Szukaj albo wpisz adres')); $('fq').placeholder = T('Znajdź na stronie');
}
const ls = $('lang'); ls.append(...['system', ...PakerI18n.CODES].map((c) => el('option', { value: c }, c))); try { ls.value = localStorage.getItem('paker-lang') || 'system'; } catch { ls.value = 'system'; } if (!ls.value) ls.value = 'system';
function setLang() { window.LANG = ls.value === 'system' ? PakerI18n.code(navigator.language) : ls.value; texts(); app.call('lang', LANG); draw(); drawPage(true); }
ls.addEventListener('change', () => { try { localStorage.setItem('paker-lang', ls.value); } catch { /* bez pamięci */ } setLang(); });
addEventListener('storage', (e) => { if (e.key === 'paker-lang') { ls.value = e.newValue || 'system'; setLang(); } });
app.on((name, d) => {
  if (name === 'state') { const was = S.active; Object.assign(S, d); if (was !== S.active) { typed = false; more = { m: false, t: false }; if (!$('find').hidden) closeFind(); } draw(); }
  if (name === 'downloads') { S.downloads = d; drawDownloads(); } if (name === 'toast') toast(d); if (name === 'ask') askUser(d).then((v) => app.call('answer', d.id, v));
  if (name === 'focus-address') { $('url').focus(); $('url').select(); } if (name === 'find') openFind(); if (name === 'found') $('fn').textContent = d.n + ' / ' + d.all; if (name === 'update') S.update = d; if (name === 'lists') { if (act().page === 'home' || act().page === 'bookmarks') drawPage(true); }
});
texts(); app.call('hello', LANG).then((r) => { Object.assign(S, { engines: r.engines, cfg: r.cfg, downloads: r.downloads, update: r.update }); rect(); drawDownloads(); });
