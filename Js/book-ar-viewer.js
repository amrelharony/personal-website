// The terminal's "book3d" command. It opens the same viewer as the buttons on the page.
(function() {
  'use strict';
  window.TermCmds = window.TermCmds || {};
  window.TermCmds.book3d = () => {
    setTimeout(() => import('/Js/book-viewer.js').then(viewer => viewer.openBook('bilingual')), 300);
    return '\ud83d\udcd8 Launching...';
  };
})();
