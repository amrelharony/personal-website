// Opens the globe of visitors: for the visitor wall, the footer and the terminal. The globe itself is in globe.js.
(function() {
  'use strict';
  window._launchGlobe = () => import('./globe.js').then(m => m.openGlobe());
  window.TermCmds = window.TermCmds || {};
  window.TermCmds.globe = window.TermCmds.world = () => {
    setTimeout(window._launchGlobe, 300);
    return 'Opening the globe…';
  };
})();
