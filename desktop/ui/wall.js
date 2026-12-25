'use strict';
/* Tła strony startowej rysowane kodem: nic nie pobierają i prawie nic nie ważą. */
(function () {
  const wave = (y, a, n, s) => { let d = `M0 900V${y}`; const w = 1600 / n; for (let i = 0; i < n; i++) { const h = a * (0.55 + ((i * 7 + s * 3) % 5) / 6); d += `Q${(i * w + w / 2).toFixed()} ${(y - h).toFixed()} ${((i + 1) * w).toFixed()} ${(y + ((i * 5 + s) % 3) * a / 9).toFixed()}`; } return d + 'V900Z'; };
  const trees = (y, c) => { let d = ''; for (let i = 0; i < 34; i++) { const x = i * 50 + ((i * 37) % 23), h = 90 + ((i * 53) % 80), b = y + ((i * 29) % 30); d += `M${x - 26} ${b}L${x} ${b - h}L${x + 26} ${b}Z`; } return `<path fill="${c}" d="${d}M0 ${y - 4}H1600V900H0Z"/>`; };
  const stars = () => { let s = ''; for (let i = 0; i < 90; i++) s += `<circle cx="${(i * 397) % 1600}" cy="${(i * 211) % 520}" r="${1 + (i % 3) * 0.6}" fill="#fff" opacity="${0.35 + (i % 5) / 8}"/>`; return s; };
  const make = (sky, sun, rest) => 'url("data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="n" x2="0" y2="1">${sky.map((c, i) => `<stop offset="${i / (sky.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient></defs><rect width="1600" height="900" fill="url(#n)"/>${sun ? `<circle cx="${sun[0]}" cy="${sun[1]}" r="${sun[2] * 2.1}" fill="${sun[3]}" opacity=".16"/><circle cx="${sun[0]}" cy="${sun[1]}" r="${sun[2]}" fill="${sun[3]}"/>` : ''}${rest}</svg>`) + '")';
  const hills = (list) => list.map(([y, a, n, c], i) => `<path fill="${c}" d="${wave(y, a, n, i)}"/>`).join('');
  window.WALLS = {
    swit: ['Świt', make(['#3f5f8f', '#8a86ad', '#e3a99a'], [1180, 520, 60, '#ffe3c2'], hills([[640, 170, 3, '#6f7299'], [720, 150, 4, '#565a82'], [800, 120, 5, '#3c4168'], [870, 70, 6, '#272c4c']]))],
    morze: ['Morze', make(['#1d5f8a', '#4a97b5', '#a5cfd0'], [380, 260, 50, '#fff3d0'], '<path fill="#1c6a86" d="M0 560H1600V900H0Z"/>' + hills([[640, 26, 9, '#195f7b'], [730, 34, 8, '#15536e'], [830, 40, 7, '#104560']]))],
    las: ['Las', make(['#3f6f6a', '#6f9c8b', '#b5c9a8'], null, hills([[600, 150, 3, '#5a8a7b']]) + trees(690, '#3d6b5c') + trees(790, '#285044') + trees(880, '#17352d'))],
    zachod: ['Zachód słońca', make(['#4b2f5e', '#a5506a', '#e98a5b'], [800, 600, 95, '#ffd98f'], hills([[690, 110, 4, '#7a3d5c'], [780, 110, 5, '#54294a'], [860, 80, 6, '#321a34']]))],
    noc: ['Noc', make(['#0a1230', '#16244e', '#2f3f73'], [1240, 190, 46, '#eef1ff'], stars() + hills([[700, 150, 3, '#1b2750'], [790, 120, 4, '#121b3b'], [870, 80, 6, '#0a1028']]))],
  };
})();
