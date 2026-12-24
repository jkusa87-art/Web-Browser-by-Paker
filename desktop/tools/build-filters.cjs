'use strict';
// Przy budowaniu wydania: gotowy silnik z aktualnych list, żeby blokada działała od pierwszego uruchomienia.
const fs = require('fs'), path = require('path');
(async () => {
  const get = async (u, tries = 4) => { try { return await once(u); } catch (e) { if (tries < 2) throw e; await new Promise((r) => setTimeout(r, 5000)); return get(u, tries - 1); } };
  const once = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(u + ' HTTP ' + r.status); return r.text(); };
  const engine = await require('../lib/shield').build(get, false), out = path.join(__dirname, '../lib/filters.bin');
  fs.writeFileSync(out, engine.serialize()); console.log('Silnik filtrów:', fs.statSync(out).size, 'B');
})().catch((e) => { console.error(e); process.exit(1); });
