'use strict';
/* Na stronach: tylko reguły ukrywające reklamy. Strona nie dostaje żadnego dostępu do programu. */
if (window === window.top && /^https?:$/.test(location.protocol)) {
  const { ipcRenderer } = require('electron');
  ipcRenderer.send('shield-dom', null);
  const seen = { classes: new Set(), ids: new Set(), hrefs: new Set() };
  let wait = 0, roots = [];
  function collect() {
    wait = 0; const out = { classes: [], ids: [], hrefs: [] }, add = (k, v) => { if (typeof v === 'string' && v && !seen[k].has(v) && seen[k].size < 20000) { seen[k].add(v); out[k].push(v); } };
    const take = (e) => { add('ids', e.id); if (e.classList) for (const c of e.classList) add('classes', c); if (e.getAttribute) add('hrefs', e.getAttribute('href')); };
    for (const r of roots.splice(0)) { take(r); if (r.querySelectorAll) for (const e of r.querySelectorAll('[id],[class],[href]')) take(e); }
    if (out.classes.length || out.ids.length || out.hrefs.length) ipcRenderer.send('shield-dom', out);
  }
  const soon = () => { if (!wait) wait = setTimeout(collect, 60); };
  window.addEventListener('DOMContentLoaded', () => {
    roots.push(document.documentElement); collect();
    new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'attributes') roots.push(m.target); else for (const n of m.addedNodes) if (n.nodeType === 1) roots.push(n); } if (roots.length > 3000) roots = [document.documentElement]; if (roots.length) soon(); })
      .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'id'] });
  }, { once: true });
}
