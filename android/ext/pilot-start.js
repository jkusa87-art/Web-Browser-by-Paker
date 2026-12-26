'use strict';
/* Pilot telewizora na stronach (paker-pilot.js): na stronach chodzi się kulką (PakerCursor.kt), więc zostaje z niego tylko przewijanie filmu na pełnym ekranie. */
window.PakerTv = false; /* na stronach zostaje klawiatura systemowa: kulka zabiera strzałki */
window.PakerPilotHold = window.PakerPilotCss = window.PakerPilotFrames = window.PakerPilotSite = true;
window.PakerPilotEdge = (dir) => { if (window !== window.top) browser.runtime.sendMessage({ pilotOut: dir }); else if (dir === 'up') browser.runtime.sendMessage({ pilotUp: true }); else return false; return true; };
