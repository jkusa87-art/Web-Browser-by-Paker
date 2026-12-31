'use strict';
/* Język i tryb prywatny ustawione przed pierwszym rysowaniem okna. */
(function () {
  const I = window.PakerI18n; let v = null; try { v = localStorage.getItem('paker-lang'); } catch { /* bez pamięci */ }
  window.LANG = I.CODES.includes(v) ? v : I.code(navigator.language); document.documentElement.lang = window.LANG;
  window.PRIVATE = /private=1/.test(location.search); if (window.PRIVATE) document.documentElement.classList.add('private');
  window.OKNO = /okno=1/.test(location.search); if (window.OKNO) document.documentElement.classList.add('okno'); // program Paker w osobnym oknie: bez kart i paska adresu
  window.T = (k, vars) => I.t(window.LANG, k, vars);
})();
