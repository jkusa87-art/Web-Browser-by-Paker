'use strict';
/* Sejf logowania: przeglądarka trzyma sesję tylko w pamięci, a na dysk trafiają same pliki cookie, zaszyfrowane hasłem użytkownika (scrypt + AES-256-GCM). */
const fs = require('fs'), crypto = require('crypto');
const P = { N: 131072, r: 8, p: 1, maxmem: 1 << 28 };
const derive = (pass, salt) => new Promise((ok, no) => crypto.scrypt(pass, salt, 32, P, (e, k) => (e ? no(e) : ok(k))));
module.exports = function (file) {
  let key = null, salt = null;
  const exists = () => fs.existsSync(file);
  async function open(pass) { const b = JSON.parse(fs.readFileSync(file, 'utf8')), s = Buffer.from(b.salt, 'base64'), k = await derive(pass, s); try { const d = crypto.createDecipheriv('aes-256-gcm', k, Buffer.from(b.iv, 'base64')); d.setAuthTag(Buffer.from(b.tag, 'base64')); const t = Buffer.concat([d.update(Buffer.from(b.data, 'base64')), d.final()]).toString('utf8'); key = k; salt = s; return JSON.parse(t); } catch { return null; } }
  async function create(pass) { salt = crypto.randomBytes(16); key = await derive(pass, salt); }
  function save(list) { if (!key) return; const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv), data = Buffer.concat([c.update(JSON.stringify(list), 'utf8'), c.final()]); fs.writeFileSync(file + '.tmp', JSON.stringify({ v: 1, salt: salt.toString('base64'), iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') }), { mode: 0o600 }); fs.renameSync(file + '.tmp', file); }
  const read = async (ses) => (await ses.cookies.get({})).filter((c) => !c.session || c.name); // także ciasteczka „do zamknięcia”: decyduje sejf
  async function write(ses, list) { for (const c of list) { if (c.expirationDate && c.expirationDate < Date.now() / 1000) continue; const host = c.domain.replace(/^\./, ''), o = { url: (c.secure ? 'https://' : 'http://') + host + c.path, name: c.name, value: c.value, path: c.path, secure: c.secure, httpOnly: c.httpOnly, sameSite: c.sameSite }; if (!c.hostOnly) o.domain = c.domain; if (c.expirationDate) o.expirationDate = c.expirationDate; try { await ses.cookies.set(o); } catch { /* ciasteczko, którego nie da się odtworzyć */ } } }
  return { exists, open, create, save, read, write, unlocked: () => !!key, lock: () => { key = null; salt = null; }, remove: () => { key = null; try { fs.unlinkSync(file); } catch { /* już usunięty */ } } };
};
