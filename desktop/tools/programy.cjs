'use strict';
// Odświeża wbudowaną listę programów i małe ikony. Użycie: node tools/programy.cjs <folder strony pakersoft.com> (potrzebny ImageMagick)
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), site = process.argv[2], ui = path.join(__dirname, '../ui'), { compact } = require('../ui/programy.js');
const d = compact(JSON.parse(fs.readFileSync(path.join(site, 'apps.json'), 'utf8'))), dir = path.join(ui, 'prog'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
d.apps = d.apps.filter((a) => { const f = path.join(site, new URL(a.i).pathname); if (!fs.existsSync(f)) { console.warn('brak ikony', a.id); return false; } execFileSync('convert', [f, '-resize', '96x96', '-quality', '82', path.join(dir, a.id + '.webp')]); return true; });
fs.writeFileSync(path.join(ui, 'programy-dane.js'), '/* robi tools/programy.cjs */\nwindow.PROGRAMY=' + JSON.stringify({ v: new Date().toISOString().slice(0, 10), ...d }) + ';\n'); console.log(d.apps.length, 'programów');
