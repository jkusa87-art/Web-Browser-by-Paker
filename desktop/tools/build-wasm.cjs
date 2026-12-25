'use strict';
// Kompiluje silnik blokady do WebAssembly (wydanie na starsze systemy Windows) i kładzie go jako native/shield.wasm.
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../native/wasm'), T = 'wasm32-unknown-unknown';
execFileSync('rustup', ['target', 'add', T], { stdio: 'inherit' }); execFileSync('cargo', ['build', '--release', '--locked', '--target', T], { cwd: dir, stdio: 'inherit' });
fs.copyFileSync(path.join(dir, 'target', T, 'release/paker_shield_wasm.wasm'), path.join(dir, '../shield.wasm')); console.log('native/shield.wasm gotowy');
