// Opens the live trades: for the footer and the terminal. The trades themselves are in trades.js.
(function() {
  'use strict';
  window._launchTrades = () => import('./trades.js').then(m => m.openTrades());
  window.TermCmds = window.TermCmds || {};
  window.TermCmds.datamesh = window.TermCmds.visualizer = () => {
    setTimeout(window._launchTrades, 300);
    return 'Opening the live trades…';
  };
})();
