'use strict';
/* Zakładki i historia z przeglądarek zainstalowanych na tym komputerze. Czytamy kopie plików, niczego w obcej przeglądarce nie zmieniamy.
   Haseł nie ruszamy: przeglądarki szyfrują je tylko dla siebie, więc przenosi się je plikiem CSV z ich własnego menedżera. */
const fs = require('fs'), os = require('os'), path = require('path');
let sql = null; try { sql = require('node:sqlite'); } catch { /* starszy silnik: tylko zakładki z rodziny Chrome */ }
const has = (...p) => fs.existsSync(path.join(...p)), json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
function roots(env = process.env, home = os.homedir(), plat = process.platform) {
  const L = env.LOCALAPPDATA || '', R = env.APPDATA || '', C = env.XDG_CONFIG_HOME || path.join(home, '.config');
  return (plat === 'win32'
    ? [['Google Chrome', L, 'Google/Chrome/User Data'], ['Microsoft Edge', L, 'Microsoft/Edge/User Data'], ['Brave', L, 'BraveSoftware/Brave-Browser/User Data'], ['Vivaldi', L, 'Vivaldi/User Data'], ['Chromium', L, 'Chromium/User Data'], ['Opera', R, 'Opera Software/Opera Stable'], ['Opera GX', R, 'Opera Software/Opera GX Stable'], ['Firefox', R, 'Mozilla/Firefox', true]]
    : [['Google Chrome', C, 'google-chrome'], ['Microsoft Edge', C, 'microsoft-edge'], ['Brave', C, 'BraveSoftware/Brave-Browser'], ['Vivaldi', C, 'vivaldi'], ['Chromium', C, 'chromium'], ['Chromium', home, 'snap/chromium/common/chromium'], ['Opera', C, 'opera'], ['Firefox', home, '.mozilla/firefox', true], ['Firefox', home, 'snap/firefox/common/.mozilla/firefox', true]])
    .filter((x) => x[1]).map(([name, base, dir, fox]) => ({ name, dir: path.join(base, dir), fox: !!fox }));
}
function sources(list = roots()) {
  const out = [];
  for (const r of list) try {
    const base = r.fox && has(r.dir, 'Profiles') ? path.join(r.dir, 'Profiles') : r.dir; let names = {};
    if (!r.fox) try { const c = json(path.join(r.dir, 'Local State')).profile.info_cache; for (const k in c) names[k] = String(c[k].name || ''); } catch { /* Opera nie ma listy profili */ }
    const dirs = ['.', ...fs.readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)], found = dirs.filter((d) => (r.fox ? sql && has(base, d, 'places.sqlite') : (d === '.' || d === 'Default' || /^Profile \d+$/.test(d)) && (has(base, d, 'Bookmarks') || (sql && has(base, d, 'History')))));
    for (const d of found) out.push({ id: path.join(base, d), name: r.name, profile: found.length > 1 ? (r.fox ? d.replace(/^[^.]*\./, '') : names[d] || d) : '', fox: r.fox, at: Math.max(...['places.sqlite', 'History', 'Bookmarks'].map((f) => { try { return fs.statSync(path.join(base, d, f)).mtimeMs; } catch { return 0; } })) });
  } catch { /* tej przeglądarki tu nie ma */ }
  return out.sort((a, b) => b.at - a.at);
}
function query(file, tmp, jobs) { // działająca przeglądarka trzyma plik, więc pytamy kopię
  const dir = fs.mkdtempSync(path.join(tmp, 'import-')); let db;
  try { const to = path.join(dir, 'x.sqlite'); fs.copyFileSync(file, to); for (const s of ['-wal', '-journal']) if (fs.existsSync(file + s)) fs.copyFileSync(file + s, to + s); db = new sql.DatabaseSync(to); return jobs.map((q) => db.prepare(q).all()); }
  finally { try { if (db) db.close(); } catch { /* zamknięta */ } fs.rmSync(dir, { recursive: true, force: true }); }
}
const EPOCH = 11644473600000; // Chrome liczy mikrosekundy od 1601 roku
function chromeMarks(file) {
  const out = [], r = json(file).roots || {};
  const walk = (n, b, d) => { for (const x of (n && n.children) || []) { if (x.type === 'url') out.push({ url: x.url, title: x.name, t: Math.max(0, Math.round(+x.date_added / 1000 - EPOCH) || 0), b, d }); else if (d.length < 30) walk(x, b, x.name ? d.concat(x.name) : d); } };
  for (const k of ['bookmark_bar', 'other', 'synced', ...Object.keys(r).filter((k) => !['bookmark_bar', 'other', 'synced', 'trash'].includes(k))]) if (r[k] && typeof r[k] === 'object') walk(r[k], k === 'bookmark_bar', []);
  return out;
}
function foxMarks(all) { // drzewo folderów Firefoksa; etykiety (tags) to nie foldery
  const kids = new Map(), out = []; for (const x of all) { if (!kids.has(x.parent)) kids.set(x.parent, []); kids.get(x.parent).push(x); }
  const walk = (id, b, d) => { for (const x of kids.get(id) || []) { if (x.type === 1) out.push({ url: x.url, title: x.title, t: x.t, b, d }); else if (d.length < 30) walk(x.id, b, x.title ? d.concat(x.title) : d); } };
  for (const g of ['toolbar_____', 'menu________', 'unfiled_____', 'mobile______']) { const r = all.find((x) => x.guid === g); if (r) walk(r.id, g === 'toolbar_____', []); } return out;
}
/* ikony stron z tej samej przeglądarki, żeby zakładki wyglądały znajomo; tylko dla podanych adresów */
function icons(src, hosts, host, tmp) {
  const f = path.join(src.id, 'Favicons'), out = {}; if (src.fox || !sql || !hosts.size || !fs.existsSync(f)) return out; const dir = fs.mkdtempSync(path.join(tmp, 'import-')); let db;
  try {
    const to = path.join(dir, 'x.sqlite'); fs.copyFileSync(f, to); if (fs.existsSync(f + '-journal')) fs.copyFileSync(f + '-journal', to + '-journal'); db = new sql.DatabaseSync(to); const want = new Map(); for (const x of db.prepare('SELECT page_url u, icon_id i FROM icon_mapping').iterate()) { const h = host(x.u); if (hosts.has(h) && !want.has(h)) want.set(h, x.i); }
    const q = db.prepare('SELECT image_data d FROM favicon_bitmaps WHERE icon_id=? AND length(image_data) BETWEEN 60 AND 20000 ORDER BY abs(width-32) LIMIT 1'); for (const [h, i] of want) { const r = q.get(i), b = r && Buffer.from(r.d); if (b && b.readUInt32BE(0) === 0x89504e47) out[h] = 'data:image/png;base64,' + b.toString('base64'); }
  } catch { /* bez ikon też dobrze */ } finally { try { if (db) db.close(); } catch { /* zamknięta */ } fs.rmSync(dir, { recursive: true, force: true }); } return out;
}
function read(src, tmp) {
  if (src.fox) { const [all, history] = query(path.join(src.id, 'places.sqlite'), tmp, [
    'SELECT b.id id, b.parent parent, b.type type, b.guid guid, b.title title, b.dateAdded/1000 t, p.url url FROM moz_bookmarks b LEFT JOIN moz_places p ON p.id=b.fk WHERE b.type IN (1,2) ORDER BY b.parent,b.position LIMIT 60000',
    'SELECT url, title, last_visit_date/1000 t FROM moz_places WHERE hidden=0 AND last_visit_date>0 ORDER BY last_visit_date DESC LIMIT 8000']); return { marks: foxMarks(all), history }; }
  let marks = [], history = []; const b = path.join(src.id, 'Bookmarks'), h = path.join(src.id, 'History');
  if (fs.existsSync(b)) marks = chromeMarks(b);
  if (sql && fs.existsSync(h)) [history] = query(h, tmp, [`SELECT url, title, last_visit_time/1000-${EPOCH} t FROM urls WHERE hidden=0 AND last_visit_time>0 ORDER BY last_visit_time DESC LIMIT 8000`]);
  return { marks, history };
}
module.exports = { roots, sources, read, icons, chromeMarks, sql: () => sql };
