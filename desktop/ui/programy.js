'use strict';
/* Programy Paker działające w przeglądarce. Lista i ikony są w programie (działa bez sieci), a raz na dobę odświeżamy ją z pakersoft.com, więc nowe programy pojawiają się same. */
(function () {
  const HOME = 'https://pakersoft.com/', bare = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, String(v).replace(/\s*by Paker$/i, '').slice(0, 60)]));
  function compact(d) {
    const sec = {}, apps = []; const names = Object.fromEntries((d.sections || []).map((s) => [s.id, s.name]));
    for (const a of d.apps || []) { if (!a || typeof a.web !== 'string' || !a.web.startsWith(HOME) || !/^[\w-]{1,60}$/.test(a.id)) continue; const s = a.game ? 'g-' + ((a.group && a.group.pl) || '') : String(a.section || a.category || ''); sec[s] = a.game ? a.group || {} : names[a.section] || {}; apps.push({ id: a.id, u: a.web, g: a.game ? 1 : 0, s, n: bare(a.names || { pl: a.name }), i: String(a.icon || '').replace(/^https:\/\/jkusa87-art\.github\.io\//, HOME) }); }
    return { apps, sec };
  }
  if (typeof module !== 'undefined') { module.exports = { compact }; return; }
  const own = new Set(window.PROGRAMY.apps.map((a) => a.id)), KEY = 'programy'; let data = window.PROGRAMY, at = 0;
  try { const c = JSON.parse(localStorage.getItem(KEY)); if (c && c.v === window.PROGRAMY.v && c.apps.length > 20) { data = c; at = c.at; } } catch { /* pierwsza lista jest w programie */ }
  const tr = (o) => o[window.LANG] || o.en || o.pl || '';
  window.Programy = {
    list: () => data.apps.map((a) => ({ id: a.id, url: a.u, game: !!a.g, sec: a.s, name: tr(a.n), all: Object.values(a.n).join(' ').toLowerCase(), img: a.i, icon: own.has(a.id) ? 'prog/' + a.id + '.webp' : a.i.startsWith(HOME) ? a.i : 'icon.png' })),
    section: (s) => tr(data.sec[s] || {}),
    /* true, gdy przyszło coś nowego */
    async refresh() { if (Date.now() - at < 864e5) return false; at = Date.now(); try { const r = await fetch(HOME + 'apps.json', { credentials: 'omit', signal: AbortSignal.timeout(20000) }); if (!r.ok) return false; const c = compact(await r.json()); if (c.apps.length < 20) return false; const same = JSON.stringify(c.apps) === JSON.stringify(data.apps); data = { ...c, v: window.PROGRAMY.v, at }; localStorage.setItem(KEY, JSON.stringify(data)); return !same; } catch { return false; } },
  };
})();
