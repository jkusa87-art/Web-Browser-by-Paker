'use strict';
/* Otwieranie pobranych plików w programach Paker. Plik trafia prosto do strony programu w tej przeglądarce, przez jej pole „wybierz plik”; nigdzie nie jest wysyłany. */
const HOME = 'https://pakersoft.com/';
const APPS = {
  'pdf-reader': ['pdf-reader/', '#fileInput', 'pdf'],
  'pdf-editor': ['pdf-editor/', '#fileInput', 'pdf'],
  office: ['Office-by-Paker/', '#fileinput', 'docx docm dotx odt ott xlsx xlsm xltx ods csv tsv pptx pptm potx ppsx odp'],
  photo: ['Photo-by-Paker/', '#fileIn', 'jpg jpeg png gif webp bmp avif heic heif tif tiff dng cr2 cr3 nef arw'],
  books: ['Books-by-Paker/', '#bFile', 'epub fb2 cbz m4b'],
  cad: ['CAD-by-Paker/', '#fIn', 'dxf dwg plt hpgl gbr gtl gbl drl'],
  paker: ['Paker/', '#openInput', 'zip rar 7z tar gz tgz bz2 xz'],
};
const ext = (n) => (/\.([a-z0-9]{1,5})$/i.exec(String(n || '')) || ['', ''])[1].toLowerCase();
const forFile = (n) => { const e = ext(n); return e ? Object.keys(APPS).filter((id) => APPS[id][2].split(' ').includes(e)) : []; };
/* wc = karta z otwartą stroną programu. Sprawdzamy adres tuż przed podaniem pliku. */
async function give(wc, id, file, home = HOME, ms = 25000) {
  const [dir, sel] = APPS[id], from = Date.now(), end = from + ms, sleep = (t) => new Promise((r) => setTimeout(r, t)), here = () => !wc.isDestroyed() && wc.getURL().startsWith(home + dir);
  let ok = false; while (!ok && Date.now() < end && !wc.isDestroyed()) { await sleep(300); const calm = Date.now() - from > 9000; /* program z długo ładowanym dodatkiem też już działa */ if (here() && (calm || !wc.isLoading())) ok = await wc.executeJavaScriptInIsolatedWorld(1208, [{ code: `document.readyState!==${calm ? "'loading'" : "'x'&&document.readyState==='complete'"}&&!!document.querySelector(${JSON.stringify(sel)})` }]).catch(() => false); }
  if (!ok) return false; await sleep(500); if (!here()) return false; const g = wc.debugger, was = g.isAttached();
  try { if (!was) g.attach('1.3'); const { root } = await g.sendCommand('DOM.getDocument', { depth: 0 }), { nodeId } = await g.sendCommand('DOM.querySelector', { nodeId: root.nodeId, selector: sel }); if (!nodeId || !here()) return false; await g.sendCommand('DOM.setFileInputFiles', { nodeId, files: [file] }); return true; } catch { return false; } finally { if (!was) try { g.detach(); } catch { /* odłączony */ } }
}
module.exports = { HOME, APPS, forFile, give };
