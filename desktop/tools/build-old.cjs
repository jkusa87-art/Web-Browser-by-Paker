'use strict';
/* Wydanie na starsze systemy (Windows XP, Vista, 7, 8, 8.1): ten sam program na 32-bitowym silniku electron-legacy (Electron z Chromium, który nadal obsługuje te systemy).
   Silnik jest przypięty do wersji i sumy SHA-256; bez argumentu buduje dist-old/win-ia32-unpacked, z argumentem „silnik” tylko go pobiera. */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process'), root = path.join(__dirname, '..');
const V = '44.13.1', SHA = '2babc330c38f3745b066ebe30d4a2288071a70ebed95e612a45b1f567810e061', URL_ = `https://github.com/Alex313031/electron-legacy/releases/download/v${V}/electron-v${V}-win32-ia32.zip`, dir = path.join(root, 'old-engine');
(async () => {
  if (!fs.existsSync(path.join(dir, 'electron.exe'))) {
    let b; for (let n = 1; !b; n++) try { const r = await fetch(URL_); if (!r.ok) throw new Error('HTTP ' + r.status); b = Buffer.from(await r.arrayBuffer()); } catch (e) { if (n > 3) throw e; await new Promise((x) => setTimeout(x, 5000)); }
    if (crypto.createHash('sha256').update(b).digest('hex') !== SHA) throw new Error('Zła suma kontrolna silnika'); fs.writeFileSync(path.join(root, 'old-engine.zip'), b); fs.mkdirSync(dir, { recursive: true }); if (process.platform === 'win32') execFileSync(process.env.SystemRoot + '\\System32\\tar.exe', ['-xf', 'old-engine.zip', '-C', 'old-engine'], { cwd: root }); else execFileSync('unzip', ['-q', '-o', 'old-engine.zip', '-d', 'old-engine'], { cwd: root }); fs.unlinkSync(path.join(root, 'old-engine.zip')); console.log('silnik', V);
  }
  if (process.argv[2] === 'silnik') return;
  const base = require('../package.json').build, { build, Platform, Arch } = require('electron-builder');
  await build({ targets: Platform.WINDOWS.createTarget('dir', Arch.ia32), publish: 'never', config: { ...base, electronVersion: V, electronDist: dir, npmRebuild: false, asarUnpack: [], directories: { output: 'dist-old' }, files: [...base.files.filter((f) => f !== 'native/shield.node'), 'native/shield-wasm.js', 'native/shield.wasm', '!native/shield.node'], extraMetadata: { old: true } } });
  const exe = path.join(root, 'dist-old/win-ia32-unpacked/Web Browser by Paker.exe'), b = fs.readFileSync(exe), pe = b.readUInt32LE(0x3c), sub = b.readUInt16LE(pe + 24 + 48) + '.' + b.readUInt16LE(pe + 24 + 50), arch = b.readUInt16LE(pe + 4);
  if (arch !== 0x14c || sub !== '5.1') throw new Error(`Program nie jest dla starych systemów: ${arch.toString(16)} ${sub}`); console.log('32 bity, od Windows', sub);
  const list = execFileSync(process.execPath, [require.resolve('@electron/asar/bin/asar.js'), 'list', path.join(root, 'dist-old/win-ia32-unpacked/resources/app.asar')], { encoding: 'utf8', maxBuffer: 1e8 }); if (!/shield\.wasm/.test(list) || /shield\.node/.test(list)) throw new Error('silnik blokady w paczce: ' + list.split('\n').filter((x) => /native/.test(x)).join(' '));
})().catch((e) => { console.error(e); process.exit(1); });
