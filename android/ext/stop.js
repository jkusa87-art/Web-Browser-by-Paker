'use strict';
const q = new URLSearchParams(location.search), u = q.get('u') || '', w = q.get('w'), T = (k, v) => PakerI18n.t(q.get('l'), k, v), $ = (id) => document.getElementById(id);
const TEXT = __TEXT__;
const x = TEXT[w] || TEXT.list; document.body.className = w === 'family' ? 'family' : ''; $('h').textContent = T(x[0]); $('p').textContent = T(x[1], { n: q.get('n') || '' }); let host = ''; try { const a = new URL(u); if (/^https?:$/.test(a.protocol)) host = a.hostname; } catch { /* zły adres */ } $('c').textContent = host; document.title = host;
$('go').textContent = T(w === 'family' ? 'Zezwól na tę stronę' : 'Otwórz mimo to'); $('back').textContent = T('Wstecz'); $('back').onclick = () => { if (history.length > 1) history.back(); else location.replace('about:blank'); };
$('go').onclick = async (e) => { if (!e.isTrusted || !host || window !== window.top) return; if (await browser.runtime.sendMessage({ proceed: u, why: w })) location.replace(u); };
