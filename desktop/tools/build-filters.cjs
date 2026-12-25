'use strict';
// Przy budowaniu wydania: gotowy silnik z aktualnych list, żeby blokada działała od pierwszego uruchomienia.
const fs = require('fs'), path = require('path');
(async () => {
  const get = async (u, tries = 8) => { try { return await once(u); } catch (e) { if (tries < 2) throw e; await new Promise((r) => setTimeout(r, 20000)); return get(u, tries - 1); } };
  const once = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(u + ' HTTP ' + r.status); return r.text(); };
  const S = require('../lib/shield'), set = await S.build(get, false); S.saveSet(S.BUNDLED, set);
  for (const f of fs.readdirSync(S.BUNDLED)) console.log(f, fs.statSync(path.join(S.BUNDLED, f)).size, 'B');
})().catch((e) => { console.error(e); process.exit(1); });
