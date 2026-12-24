'use strict';
// Kompiluje silnik blokady (Rust) i kładzie go jako native/shield.node.
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../native');
execFileSync('cargo', ['build', '--release', '--locked'], { cwd: dir, stdio: 'inherit' });
const name = { win32: 'paker_shield.dll', darwin: 'libpaker_shield.dylib' }[process.platform] || 'libpaker_shield.so';
fs.copyFileSync(path.join(dir, 'target/release', name), path.join(dir, 'shield.node')); console.log('native/shield.node gotowy');
