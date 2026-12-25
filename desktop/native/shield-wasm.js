'use strict';
// Silnik blokady w WebAssembly (native/wasm) z tymi samymi funkcjami co native/shield.node. Używa go wydanie na starsze systemy Windows.
const fs = require('fs'), path = require('path');
const M = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(path.join(__dirname, 'shield.wasm'))), {}).exports;
function call(op, e, fields) {
  const b = fields.map((x) => (Buffer.isBuffer(x) ? x : Buffer.from(x, 'utf8'))), n = b.reduce((s, x) => s + 4 + x.length, 0), p = M.alloc(n) >>> 0, m = Buffer.from(M.memory.buffer, p, n); let i = 0;
  for (const x of b) { m.writeUInt32LE(x.length, i); x.copy(m, i + 4); i += 4 + x.length; }
  const r = M.call(op, e, p, n); if (r < 0) throw new Error(op === 1 ? 'stary format' : 'silnik blokady'); return Buffer.from(Buffer.from(M.memory.buffer, M.out() >>> 0, r)); // kopia: pamięć modułu może się przenieść
}
const old = new FinalizationRegistry((id) => call(8, id, [])), keep = (b) => { const h = { id: +b.toString() }; old.register(h, h.id); return h; };
module.exports = {
  bits32: true,
  build: (lists, perms) => keep(call(0, 0, lists.flatMap((l, i) => [l, Buffer.from([perms[i]])]))), load: (b) => keep(call(1, 0, [Buffer.from(b)])),
  save: (h) => call(2, h.id, []), resources: (h, s) => { call(3, h.id, [s]); }, check: (h, u, s, t, m) => call(4, h.id, [u, s, t, m]).toString(),
  csp: (h, u, s, t, m) => call(5, h.id, [u, s, t, m]).toString(), cosmetic: (h, u) => call(6, h.id, [u]).toString(), generic: (h, c, i, e) => call(7, h.id, [c, i, e]).toString(),
};
