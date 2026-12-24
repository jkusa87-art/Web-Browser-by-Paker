'use strict';
/* Na stronach i w ich ramkach: ukrywanie reklam i skrypty blokady. Strona nie dostaje żadnego dostępu do programu. */
if (/^https?:$/.test(location.protocol)) {
  const { ipcRenderer, webFrame } = require('electron');
  let r = null; try { r = ipcRenderer.sendSync('shield-start'); } catch { /* okno zamykane */ }
  /* Sygnały dla ochrony przed oszustwami: jakie pola ma strona i co obiecuje. Ocena odbywa się na komputerze. */
  if (r && r.guard) {
    const has = (q) => !!document.querySelector(q), near = (re) => [...document.querySelectorAll('input:not([type=hidden])')].slice(0, 60).some((i) => re.test([i.name, i.id, i.placeholder, i.autocomplete, i.getAttribute('aria-label'), i.labels && i.labels[0] && i.labels[0].textContent].join(' '))); let last = '';
    const look = () => { if (!document.body) return; const s = { password: has('input[type=password]'), card: near(/card.?num|numer.{0,3}karty|cc-number|cvv|cvc/i), blik: near(/blik/i), pesel: near(/pesel/i), phone: has('input[type=tel]') || near(/phone|telefon/i), email: has('input[type=email]') || near(/e-?mail/i) }; if (window === window.top) { s.title = document.title; s.text = (document.body.innerText || '').slice(0, 8000); } else if (!Object.values(s).some(Boolean)) return; const k = JSON.stringify(s); if (k !== last) { last = k; ipcRenderer.send('page-signals', s); } };
    window.addEventListener('DOMContentLoaded', () => { setTimeout(look, 300); setTimeout(look, 2000); setTimeout(look, 6000); }, { once: true }); window.addEventListener('focusin', (e) => { if (e.target && e.target.tagName === 'INPUT') setTimeout(look, 50); }, true);
  }
  if (r && r.social) { // Facebook, Instagram, X: dopisek nad wpisem, który wygląda na reklamę fałszywej inwestycji
    const inv = new RegExp(r.social.invest, 'i'), firm = new RegExp(r.social.firm, 'i'), pro = r.social.promise.map((x) => new RegExp(x, 'i')), done = new WeakMap(); let t = 0;
    const scan = () => { t = 0; for (const a of document.querySelectorAll('[role=article],article,div[aria-posinset],[data-pagelet^="FeedUnit"]')) { const x = (a.textContent || '').slice(0, 6000); if (x.length < 60 || done.get(a) === x.length) continue; done.set(a, x.length); if (a.querySelector('[data-paker-scam]') || !inv.test(x)) continue; const n = pro.filter((q) => q.test(x)).length; if (n >= 2 || (n && firm.test(x))) { const b = document.createElement('div'); b.setAttribute('data-paker-scam', ''); b.textContent = '⚠ ' + r.social.label; b.style.cssText = 'margin:6px;padding:10px 14px;border-radius:10px;background:#c62828;color:#fff;font:700 15px/1.35 system-ui,sans-serif;position:relative;z-index:5'; a.prepend(b); } } };
    window.addEventListener('DOMContentLoaded', () => { scan(); new MutationObserver(() => { if (!t) t = setTimeout(scan, 600); }).observe(document.documentElement, { childList: true, subtree: true }); }, { once: true });
  }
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
