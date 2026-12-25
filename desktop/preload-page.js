'use strict';
/* Na stronach i w ich ramkach: ukrywanie reklam i skrypty blokady. Strona nie dostaje żadnego dostępu do programu. */
if (/^https?:$/.test(location.protocol)) {
  const { ipcRenderer, webFrame } = require('electron');
  let r = null; try { r = ipcRenderer.sendSync('shield-start'); } catch { /* okno zamykane */ }
  if (r && r.store) try { if (!sessionStorage.length) for (const [k, v] of Object.entries(JSON.parse(r.store))) sessionStorage.setItem(k, v); } catch { /* strona bez pamięci sesji */ } // obudzona karta odzyskuje dane sesji, zanim ruszą skrypty strony
  /* Sygnały dla ochrony przed oszustwami: jakie pola ma strona i co obiecuje. Ocena odbywa się na komputerze. */
  if (r && r.guard) {
    const has = (q) => !!document.querySelector(q), near = (re) => [...document.querySelectorAll('input:not([type=hidden])')].slice(0, 60).some((i) => re.test([i.name, i.id, i.placeholder, i.autocomplete, i.getAttribute('aria-label'), i.labels && i.labels[0] && i.labels[0].textContent].join(' '))); let last = '';
    const look = () => { if (!document.body) return; const s = { password: has('input[type=password]'), card: near(/card.?num|numer.{0,3}karty|cc-number|cvv|cvc/i), blik: near(/blik/i), pesel: near(/pesel/i), phone: has('input[type=tel]') || near(/phone|telefon/i), email: has('input[type=email]') || near(/e-?mail/i) }; if (window === window.top) { s.title = document.title; s.text = (document.body.innerText || '').slice(0, 8000); } else if (!Object.values(s).some(Boolean)) return; const k = JSON.stringify(s); if (k !== last) { last = k; ipcRenderer.send('page-signals', s); } };
    window.addEventListener('DOMContentLoaded', () => { setTimeout(look, 300); setTimeout(look, 2000); setTimeout(look, 6000); }, { once: true }); window.addEventListener('focusin', (e) => { if (e.target && e.target.tagName === 'INPUT') setTimeout(look, 50); }, true);
  }
  /* Hasła: strona dostaje hasło dopiero po kliknięciu użytkownika w menu klucza; tu tylko rozpoznajemy formularz. */
  if (r) {
    const known = new WeakSet(), all = (q, e) => [...(e || document).querySelectorAll(q)], vis = (e) => !e.disabled && !e.readOnly && e.getClientRects().length > 0;
    const passes = () => { for (const e of all('input[type=password]')) known.add(e); return all('input').filter((e) => known.has(e) && vis(e)); };
    const TEXT = 'input:not([type]),input[type=text],input[type=email],input[type=tel]', names = () => all('input[autocomplete~=username]').filter((e) => vis(e) && e.type !== 'password');
    const userOf = (p) => { const c = all(TEXT, (p && p.form) || document).filter((e) => !known.has(e) && vis(e) && (!p || p.compareDocumentPosition(e) & 2)); return c.find((e) => /username/.test(e.autocomplete)) || c.filter((e) => /email|user|login/i.test(e.autocomplete + e.type + e.name + e.id)).pop() || c.pop() || null; };
    const kindOf = (ps) => (ps.length ? (ps.length > 1 || ps.some((e) => e.autocomplete === 'new-password') ? 'new' : 'login') : names().length ? 'user' : '');
    let last = null, wait = 0, sent = ''; const scan = () => { wait = 0; const k = kindOf(passes()); if (k !== last) { last = k; ipcRenderer.send('pw-form', k); } }, soon = () => { if (!wait) wait = setTimeout(scan, 250); };
    const grab = () => { const ps = passes().filter((e) => e.value), v = ps.map((e) => e.value), u = ps.length ? userOf(ps[0]) : names()[0], user = u ? u.value.trim() : ''; if (!v.length && !user) return; const pass = v.length < 2 ? v[0] || '' : v.find((x, i) => v.indexOf(x) !== i) || v[1], d = { user: user.slice(0, 500), pass: pass.slice(0, 2000), kind: kindOf(ps) }, k = JSON.stringify(d); if (k === sent) return; sent = k; setTimeout(() => { sent = ''; }, 3000); ipcRenderer.send('pw-save', d); };
    window.addEventListener('submit', grab, true); window.addEventListener('keydown', (e) => { if (e.isTrusted && e.key === 'Enter' && e.target && e.target.tagName === 'INPUT') grab(); }, true);
    window.addEventListener('click', (e) => { if (e.isTrusted && e.target && e.target.closest && e.target.closest('button,input[type=submit],input[type=button],[role=button],a')) grab(); }, true);
    window.addEventListener('DOMContentLoaded', () => { scan(); new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['type', 'style', 'class', 'hidden', 'disabled'] }); }, { once: true });
    const type = (e, v) => { if (!e || e.value === v) return; e.focus(); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
    /* wpisany, a niewysłany tekst: takiej karty nie wolno uśpić */
    const dirty = new Set(); let typed = false; const tell = () => { let now = false; for (const e of dirty) { if (!e.isConnected) dirty.delete(e); else if (e.isContentEditable ? e.textContent.trim() : e.value !== e.defaultValue && e.value.trim()) now = true; } if (now !== typed) { typed = now; ipcRenderer.send('pw-typed', now); } };
    window.addEventListener('input', (e) => { const t = e.isTrusted && e.composedPath()[0]; if (!t || !t.tagName || !(t.isContentEditable || t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type !== 'search')) || /^(q|s|query|search|search_query)$/i.test(t.name || '') || t.closest('[role=search]')) return; dirty.add(t); tell(); }, true); document.addEventListener('visibilitychange', tell);
    ipcRenderer.on('pw-fill', (e, d) => { const ps = passes(); if (d.user) type(ps.length ? userOf(ps[0]) : names()[0], d.user); if (!d.pass || !ps.length) return; let to = [ps.find((x) => x.autocomplete === 'current-password') || ps[0]]; if (d.fresh) { to = ps.filter((x) => x.autocomplete === 'new-password'); if (!to.length) to = ps.length > 2 ? ps.slice(1) : ps; } for (const x of to) type(x, d.pass); });
  }
  if (r && r.social) webFrame.executeJavaScriptInIsolatedWorld(1207, [{ code: r.social }]).catch(() => {}); // strażnik Facebooka i komunikatorów (lib/social.js)
  if (r) {
    const style = (s) => { if (s) try { webFrame.insertCSS(s, { cssOrigin: 'user' }); } catch { /* zła reguła */ } };
    if (r.script) webFrame.executeJavaScript(r.script).catch(() => {});
    style(r.css);

    /* reguły, których nie da się zapisać w CSS (np. „ukryj ramkę z napisem Reklama”) */
    const rx = (s) => { const m = /^\/(.+)\/([a-z]*)$/.exec(s); if (m) { try { return new RegExp(m[1], m[2]); } catch { return /(?!)/; } } return { test: (t) => t.includes(s) }; };
    const kv = (s, d) => { const i = s.indexOf(d); return i < 0 ? [s, null] : [s.slice(0, i).trim(), s.slice(i + d.length).trim()]; }, un = (s) => s.replace(/^"(.*)"$/, '$1');
    const cssTest = (pseudo) => (arg) => { const [k, v] = kv(arg, ':'), re = rx(v || ''), exact = !/^\//.test(v || ''); return (e) => { const x = getComputedStyle(e, pseudo).getPropertyValue(k); return exact ? x === v : re.test(x); }; };
    const FILTER = {
      'has-text': (a) => { const re = rx(a); return (e) => re.test(e.textContent || ''); }, 'min-text-length': (a) => (e) => (e.textContent || '').length >= +a,
      'matches-attr': (a) => { const [k, v] = kv(a, '='), n = rx(un(k)), w = v === null ? null : rx(un(v)), exact = !/^"?\//.test(k); return (e) => e.getAttributeNames().some((x) => (exact ? x === un(k) : n.test(x)) && (!w || (/^"?\//.test(v) ? w.test(e.getAttribute(x)) : e.getAttribute(x) === un(v)))); },
      'matches-css': cssTest(null), 'matches-css-before': cssTest('::before'), 'matches-css-after': cssTest('::after'), 'matches-path': (a) => { const re = rx(a); return () => re.test(location.pathname + location.search); },
    };
    const up = (a) => (e) => { if (/^\d+$/.test(a)) { for (let i = +a; i-- && e; ) e = e.parentElement; return e; } return e.parentElement && e.parentElement.closest(a); };
    const rules = r.procedural.map((s) => { try { const p = JSON.parse(s); return { act: p.action || null, steps: p.selector.map((o, i) => (o.type === 'css-selector' ? { css: o.arg, first: !i } : o.type === 'upward' ? { map: up(o.arg) } : o.type === 'xpath' ? { xpath: o.arg } : { test: FILTER[o.type](o.arg) })) }; } catch { return null; } }).filter(Boolean);
    function run(rule) {
      let set = [document.documentElement];
      for (const s of rule.steps) {
        if (s.css) set = s.first ? [...document.querySelectorAll(s.css)] : set.flatMap((e) => (/^\s*[>+~]/.test(s.css) ? [...(e.parentElement || document).querySelectorAll(':scope ' + s.css)].filter((x) => (/^\s*>/.test(s.css) ? e.contains(x) : true)) : /^[^\s]/.test(s.css) && e.matches(s.css) ? [e] : [...e.querySelectorAll(s.css)]));
        else if (s.test) set = set.filter(s.test); else if (s.map) set = set.map(s.map).filter(Boolean);
        else if (s.xpath) set = set.flatMap((e) => { const q = document.evaluate(s.xpath, e, null, 7, null), o = []; for (let i = 0; i < q.snapshotLength; i++) if (q.snapshotItem(i).nodeType === 1) o.push(q.snapshotItem(i)); return o; });
        if (!set.length) return;
      }
      for (const e of new Set(set)) {
        const a = rule.act; if (e === document.documentElement || e === document.body) { if (!a || a.type === 'remove') continue; }
        if (!a) e.style.setProperty('display', 'none', 'important'); else if (a.type === 'remove') e.remove(); else if (a.type === 'remove-attr') { if (e.hasAttribute(a.arg)) e.removeAttribute(a.arg); } else if (a.type === 'remove-class') { if (e.classList.contains(a.arg)) e.classList.remove(a.arg); }
        else if (a.type === 'style') for (const d of a.arg.split(';')) { const [k, v] = kv(d, ':'); if (v && e.style.getPropertyValue(k) !== v.replace(/\s*!important$/, '')) e.style.setProperty(k, v.replace(/\s*!important$/, ''), 'important'); }
      }
    }
    const runAll = () => { for (const x of rules) { try { run(x); } catch { x.bad = (x.bad || 0) + 1; } } for (let i = rules.length; i--; ) if (rules[i].bad > 3) rules.splice(i, 1); };

    const seen = { classes: new Set(), ids: new Set() }, wantGeneric = r.hide.some(Boolean); let wait = 0, roots = [];
    function collect() {
      wait = 0; const out = { classes: [], ids: [], hide: r.hide, skip: r.skip }, add = (k, v) => { if (typeof v === 'string' && v && !seen[k].has(v) && seen[k].size < 30000) { seen[k].add(v); out[k].push(v); } }, take = (e) => { add('ids', e.id); if (e.classList) for (const c of e.classList) add('classes', c); };
      for (const n of roots.splice(0)) { take(n); if (n.querySelectorAll) for (const e of n.querySelectorAll('[id],[class]')) take(e); }
      if (wantGeneric && (out.classes.length || out.ids.length)) ipcRenderer.invoke('shield-dom', out).then(style, () => {});
      if (rules.length) runAll();
    }
    const soon = () => { if (!wait) wait = setTimeout(collect, 50); };
    window.addEventListener('DOMContentLoaded', () => {
      roots.push(document.documentElement); collect(); if (!wantGeneric && !rules.length) return;
      new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'attributes') roots.push(m.target); else for (const n of m.addedNodes) if (n.nodeType === 1) roots.push(n); } if (roots.length > 3000) roots = [document.documentElement]; if (roots.length) soon(); })
        .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'id'] });
    }, { once: true });
  }
}
