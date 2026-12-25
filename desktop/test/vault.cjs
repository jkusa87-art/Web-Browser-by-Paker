'use strict';
// Sejf logowania: włączenie, ponowne uruchomienie, złe i dobre hasło, brak ciasteczek na dysku. Uruchamiane dwa razy na tym samym folderze.
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict'), dir = process.env.VAULT_DIR, second = fs.existsSync(path.join(dir, 'vault.json'));
process.env.PAKER_TEST_DIR = dir; process.env.PAKER_TEST_OFFLINE = '1'; const { app, session } = require('electron'), M = require('../main.js'); let done = false;
const wait = async (f, n) => { for (let i = 0; i < 200; i++) { let r; try { r = await f(); } catch { r = 0; } if (r) return r; await new Promise((x) => setTimeout(x, 60)); } throw new Error('Czas minął: ' + n); };
process.on('exit', (c) => { if (!done && !c) process.reallyExit(1); });
const end = async () => { done = true; app.exit(0); };
app.whenReady().then(async () => {
  const w = await wait(() => [...M.wins][0], 'okno'), js = (s) => w.ui.webContents.executeJavaScript(s), pass = async (...v) => { await wait(() => js('!$("ask").hidden&&!!$("ask").querySelector("input")'), 'pytanie'); await js(`{const i=$("ask").querySelectorAll("input"),v=${JSON.stringify(v)};i.forEach((x,k)=>x.value=v[k]);$("ask").querySelector("[type=submit]").click()}`); };
  const cookie = { url: 'https://konto.test/', name: 'sesja', value: 'TAJNA-SESJA', secure: true, httpOnly: true, sameSite: 'lax' };
  if (!second) {
    await wait(() => js('S.tabs.length===1'), 'start'); await w.ses.cookies.set({ ...cookie, expirationDate: Date.now() / 1000 + 9e5 }); await w.ses.cookies.set({ ...cookie, name: 'do-zamkniecia', domain: 'konto.test' }); await session.fromPartition('persist:facebook').cookies.set({ ...cookie, url: 'https://facebook.test/', name: 'xs', expirationDate: Date.now() / 1000 + 9e5 });
    app.on('paker-restart', async () => { const left = await session.fromPartition('persist:web').cookies.get({}); assert.equal(left.length, 0); console.log('✓ sejf założony, zwykła sesja pusta'); end(); }); js('app.call("vault",true)'); await pass('moje-haslo-1', 'moje-haslo-1');
  } else {
    assert.ok(!fs.readFileSync(path.join(dir, 'vault.json'), 'utf8').includes('TAJNA')); await pass('zle-haslo-9'); await wait(() => js('$("ask").textContent.includes("Nieprawid")||$("ask").textContent.includes("Wrong")'), 'odmowa'); assert.equal((await w.ses.cookies.get({})).length, 0); await pass('moje-haslo-1');
    const c = await wait(async () => { const x = await w.ses.cookies.get({}); return x.length === 2 && x; }, 'ciasteczka'); const a = c.find((x) => x.name === 'sesja'); assert.equal(a.value, 'TAJNA-SESJA'); assert.ok(a.httpOnly && a.secure && a.hostOnly && a.expirationDate); assert.equal(c.find((x) => x.name === 'do-zamkniecia').hostOnly, false);
    assert.equal((await session.fromPartition('vault-facebook').cookies.get({ name: 'xs' })).length, 1); assert.equal(w.ses.isPersistent(), false); await w.ses.cookies.set({ ...cookie, name: 'nowe' }); await M.saveVault(); const V = require('../lib/vault')(path.join(dir, 'vault.json')); assert.equal((await V.open('moje-haslo-1')).length, 4); console.log('✓ sejf otwiera się tylko dobrym hasłem i przywraca logowanie'); end();
  }
}).catch((e) => { console.error('BŁĄD', e); app.exit(1); });
