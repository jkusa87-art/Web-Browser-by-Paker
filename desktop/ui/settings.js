'use strict';
/* Zakładka „Ustawienia programu” we wspólnym oknie ustawień Paker. */
window.PakerProgramSettings = { mount(box, close) {
  const E = window.el, S = window.STATE, root = E('div', { class: 'set' }); box.appendChild(root);
  const set = async (k, v) => { S.cfg = await app.call('cfg', k, v); };
  const sel = (label, key, opts) => { const s = E('select', { onchange: () => set(key, s.value) }, opts.map(([v, n]) => E('option', { value: v, selected: S.cfg[key] === v }, n))); return E('label', { class: 'f' }, [E('span', {}, label), s]); };
  const sw = (label, key) => { const i = E('input', { type: 'checkbox', role: 'switch', checked: S.cfg[key], onchange: () => set(key, i.checked) }); return E('label', { class: 'sw' }, [E('span', {}, label), i]); };
  const big = (label, key) => { const i = E('input', { type: 'checkbox', role: 'switch', checked: S.cfg[key], onchange: async () => { const want = i.checked; i.checked = !want; if (key !== 'guard' || S.cfg.family) close(); S.cfg = await app.call(key, want); if (key === 'guard') i.checked = S.cfg.guard; } }); return E('label', { class: 'sw' }, [E('span', {}, label), i]); };
  const chips = (list, off) => E('div', { class: 'chips' }, list.map((h) => E('span', { class: 'chip' }, [h.replace(/^https:\/\//, ''), E('button', { type: 'button', title: T('Usuń'), 'aria-label': T('Usuń') + ' ' + h, onclick: async () => { S.cfg = await off(h); draw(); } }, '×')])));
  function draw() {
    const day = S.cfg.lists ? new Date(S.cfg.lists).toLocaleDateString(LANG) : '–', up = E('button', { type: 'button', class: 'btn sm', onclick: async () => { up.disabled = true; up.textContent = '…'; S.cfg = await app.call('lists'); draw(); } }, T('Aktualizuj teraz'));
    root.replaceChildren(sel(T('Wyszukiwarka'), 'engine', Object.entries(S.engines)), sw(T('Blokuj reklamy i śledzenie'), 'adblock'), E('div', { class: 'ln' }, [E('small', {}, T('Listy filtrów z dnia {n}', { n: day })), up]), sel(T('Okienka o plikach cookie'), 'consent', [['reject', T('Odrzucaj zbędne')], ['ask', T('Zawsze pytaj')], ['accept', T('Akceptuj wszystkie')]]), sw(T('Przywracaj karty po uruchomieniu'), 'restore'), big(T('Ochrona przed oszustwami'), 'guard'), sw(T('Strażnik Facebooka i komunikatorów'), 'social'), sw(T('Ukrywaj reklamy na Facebooku i Instagramie'), 'socialAds'), big(T('Sejf logowania (hasło przy starcie)'), 'vault'), big(T('Tryb rodzinny (hasło rodzica)'), 'family'));
    if (S.cfg.family && S.cfg.familyAllow.length) root.append(chips(S.cfg.familyAllow, (h) => { close(); return app.call('cfg', 'familyAllow', h); }));
    if (S.cfg.off.length) root.append(E('small', {}, T('Strony bez blokady reklam')), chips(S.cfg.off, (h) => app.call('site', h, true)));
    if (S.cfg.perms.length) root.append(E('small', {}, T('Zapamiętane zgody stron')), chips(S.cfg.perms, (o) => app.call('cfg', 'perm', o)));
    const clear = async (what, text) => { close(); if (await window.askUser({ text, yes: T('Wyczyść'), no: T('Anuluj') })) { await app.call('clear', what); window.toast(T('Gotowe')); window.refreshPage(); } };
    root.append(E('div', { class: 'btns' }, [E('button', { type: 'button', class: 'btn sm', onclick: () => app.call('setDefault') }, T('Ustaw jako domyślną przeglądarkę')), E('button', { type: 'button', class: 'btn sm', onclick: () => clear('history', T('Usunąć całą historię? Tego nie można cofnąć.')) }, T('Wyczyść historię')), E('button', { type: 'button', class: 'btn sm', onclick: () => clear('cookies', T('Wyczyść pliki cookie i dane stron') + '\n' + T('Wylogujesz się ze stron. Tego nie można cofnąć.')) }, T('Wyczyść pliki cookie i dane stron'))]), E('div', { class: 'btns' }, E('button', { type: 'button', class: 'btn main', style: 'margin-left:auto;min-width:96px', onclick: close }, T('OK'))));
  }
  draw(); const enter = (e) => { if (e.key === 'Enter' && !/BUTTON|SELECT/.test(e.target.tagName)) close(); }; document.addEventListener('keydown', enter); return () => document.removeEventListener('keydown', enter);
} };
