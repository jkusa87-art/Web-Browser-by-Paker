'use strict';
/* Pilot telewizora na stronach (paker-pilot.js): włącza go dopiero odpowiedź strażnika na telewizorze. Styl jest w pilot.css. */
window.PakerPilotHold = window.PakerPilotCss = window.PakerPilotFrames = window.PakerPilotSite = true;
window.PakerPilotEdge = (dir) => { if (window !== window.top) browser.runtime.sendMessage({ pilotOut: dir }); else if (dir === 'up') browser.runtime.sendMessage({ pilotUp: true }); else return false; return true; };
