'use strict';
// Dane użytkownika w plikach JSON na jego komputerze. Zapis przez plik tymczasowy, żeby przerwany zapis nic nie zepsuł.
const fs = require('fs'), path = require('path');
module.exports = function (dir) {
  const data = new Map(), timers = new Map();
  const file = (n) => path.join(dir, n + '.json');
  function get(name, fallback) {
    if (!data.has(name)) {
      let v; try { v = JSON.parse(fs.readFileSync(file(name), 'utf8')); } catch { /* pierwszy raz albo uszkodzony */ }
      data.set(name, v && typeof v === 'object' && Array.isArray(v) === Array.isArray(fallback) ? v : fallback);
    }
    return data.get(name);
  }
  function flush(name) {
    clearTimeout(timers.get(name)); timers.delete(name);
    try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file(name) + '.tmp', JSON.stringify(data.get(name)), { mode: 0o600 }); fs.renameSync(file(name) + '.tmp', file(name)); } catch (e) { console.warn('Zapis', name, e.message); }
  }
  function save(name) { if (!timers.has(name)) timers.set(name, setTimeout(() => flush(name), 800)); }
  return { get, set: (n, v) => { data.set(n, v); save(n); }, save, flushAll: () => [...timers.keys()].forEach(flush) };
};
