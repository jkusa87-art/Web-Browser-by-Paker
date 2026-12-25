'use strict';
/* Na stronach i w ich ramkach: jakie pola ma strona i co obiecuje. Strona nie ma dostępu do tego kodu. */
browser.runtime.sendMessage({ start: true }).then((r) => {
  if (!r) return; if (r.tv) window.PakerPilotHold = false; if (r.social) PakerSocial(r.social); if (!r.guard) return;
  const has = (q) => !!document.querySelector(q), near = (re) => [...document.querySelectorAll('input:not([type=hidden])')].slice(0, 60).some((i) => re.test([i.name, i.id, i.placeholder, i.autocomplete, i.getAttribute('aria-label'), i.labels && i.labels[0] && i.labels[0].textContent].join(' '))); let last = '';
  const look = () => { if (!document.body) return; const s = { password: has('input[type=password]'), card: near(/card.?num|numer.{0,3}karty|cc-number|cvv|cvc/i), blik: near(/blik/i), pesel: near(/pesel/i), phone: has('input[type=tel]') || near(/phone|telefon/i), email: has('input[type=email]') || near(/e-?mail/i) }; if (window === window.top) { s.title = document.title; s.text = (document.body.innerText || '').slice(0, 8000); } else if (!Object.values(s).some(Boolean)) return; const k = JSON.stringify(s); if (k !== last) { last = k; browser.runtime.sendMessage({ sig: s }).catch(() => {}); } };
  const go = () => { setTimeout(look, 300); setTimeout(look, 2000); setTimeout(look, 6000); }; if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', go, { once: true }); else go();
  window.addEventListener('focusin', (e) => { if (e.target && e.target.tagName === 'INPUT') setTimeout(look, 50); }, true);
}).catch(() => {});
browser.runtime.onMessage.addListener((m) => { if (m.pilot && window === window.top) { window.focus(); PakerPilot.move('Arrow' + m.pilot[0].toUpperCase() + m.pilot.slice(1)); } if (m.stop && window === window.top) location.replace(m.stop); });
