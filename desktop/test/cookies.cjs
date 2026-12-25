'use strict';
// Obce ciasteczka: strona b.test wczytana jako obrazek i ramka na a.test nie dostaje swoich ciasteczek, a ciasteczka partycjonowane działają.
const https = require('https'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('node:assert/strict'), { execFileSync } = require('child_process');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'paker-ck-')); process.env.PAKER_TEST_DIR = dir; process.env.PAKER_TEST_OFFLINE = '1'; const k = path.join(dir, 'k.pem'), c = path.join(dir, 'c.pem');
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', k, '-out', c, '-days', '2', '-subj', '/CN=t'], { stdio: 'ignore' });
const { app, session } = require('electron'); app.commandLine.appendSwitch('host-resolver-rules', 'MAP *.test 127.0.0.1'); app.commandLine.appendSwitch('no-proxy-server');
let port, seen = {}, done = false; process.on('exit', (x) => { if (!done && !x) process.reallyExit(1); }); const sleep = (n) => new Promise((r) => setTimeout(r, n));
const server = https.createServer({ key: fs.readFileSync(k), cert: fs.readFileSync(c) }, (q, r) => {
  if (q.headers.host.startsWith('b.')) seen[q.url] = q.headers.cookie || ''; r.setHeader('Content-Type', 'text/html'); r.setHeader('Cache-Control', 'no-store');
  if (q.url === '/zaloguj') r.setHeader('Set-Cookie', 'sesja=1; SameSite=None; Secure'); if (q.url === '/ramka') r.setHeader('Set-Cookie', ['osobne=1; SameSite=None; Secure; Partitioned', 'sledzace=1; SameSite=None; Secure']);
  r.end(q.url === '/strona' ? `<iframe src="https://b.test:${port}/ramka"></iframe><img src="https://b.test:${port}/obrazek">` : 'x');
});
const M = require('../main.js'); setTimeout(() => app.exit(1), 60000);
server.listen(0, '127.0.0.1', () => app.whenReady().then(async () => {
  port = server.address().port; await sleep(2000); const t = [...M.wins][0].active; session.fromPartition('persist:web').setCertificateVerifyProc((r, cb) => cb(0));
  t.go(`https://b.test:${port}/zaloguj`); await sleep(1200); t.go(`https://b.test:${port}/wlasna`); await sleep(1200); assert.equal(seen['/wlasna'], 'sesja=1');
  t.go(`https://a.test:${port}/strona`); await sleep(2000); assert.deepEqual([seen['/ramka'], seen['/obrazek']], ['', '']); assert.equal(await t.wc.mainFrame.frames[0].executeJavaScript('document.cookie'), 'osobne=1');
  assert.equal(t.wc.getWebRTCIPHandlingPolicy(), 'default_public_interface_only'); console.log('✓ obce ciasteczka zablokowane, własne i partycjonowane działają'); done = true; app.exit(0);
}).catch((e) => { console.error('BŁĄD', e); app.exit(1); }));
