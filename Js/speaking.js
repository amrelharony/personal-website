(() => {
  'use strict';

  const archive = document.getElementById('sessions');
  const filters = archive.querySelector('.session-filters');
  const cards = Array.from(archive.querySelectorAll('[data-kind]'));
  const viewer = document.getElementById('session-viewer');
  const image = viewer.querySelector('img');
  let visible = cards;
  let index = 0;

  const year = filters.querySelector('select');
  const buttons = Array.from(filters.querySelectorAll('button'));
  function applyFilters(kind) {
    const inYear = cards.filter(card => card.querySelector('time').dateTime.startsWith(year.value));
    const matches = key => inYear.filter(card => key === 'all' || key === card.dataset.kind);
    if (!matches(kind).length) kind = 'all';
    visible = matches(kind);
    for (const button of buttons) {
      const count = matches(button.dataset.filter).length;
      button.querySelector('span').textContent = count;
      button.disabled = !count;
      button.setAttribute('aria-pressed', String(button.dataset.filter === kind));
    }
    for (const card of cards) card.hidden = !visible.includes(card);
    archive.dispatchEvent(new Event('sessions')); // The 3D stage plays the same list.
  }
  year.addEventListener('change', () => applyFilters(filters.querySelector('[aria-pressed=true]').dataset.filter));
  filters.addEventListener('click', event => {
    const choice = event.target.closest('[data-filter]');
    if (choice) applyFilters(choice.dataset.filter);
  });
  applyFilters('all');
  filters.hidden = false;

  // A session link can also be opened from browser history after filtering.
  function revealSession() {
    const target = cards.find(card => '#' + card.id === location.hash);
    if (!target?.hidden) return;
    year.value = '';
    applyFilters('all');
    target.scrollIntoView({ block: 'start' });
  }
  window.addEventListener('hashchange', revealSession);
  window.addEventListener('pageshow', revealSession);

  // The original photo links also work without JavaScript or native dialogs.
  if (!viewer.showModal) return;

  function show(next) {
    index = (next + visible.length) % visible.length;
    const card = visible[index];
    const photo = card.querySelector('img');
    // The page shows a smaller copy. The link holds the full photo.
    image.src = photo.closest('a').href;
    image.alt = photo.alt;
    viewer.querySelector('#session-index').textContent = (index + 1) + ' / ' + visible.length;
    viewer.querySelector('#session-title').textContent = card.querySelector('h3').textContent;
    viewer.querySelector('#session-location').textContent =
      card.querySelector('.session-event').textContent + ' · ' + card.querySelector('.session-date').textContent;
    const note = viewer.querySelector('#session-note');
    note.textContent = card.querySelector('.session-note')?.textContent || '';
    note.hidden = !note.textContent;
    viewer.scrollTop = 0;
  }

  archive.addEventListener('click', event => {
    const link = event.target.closest('.session-photo');
    if (!link || event.altKey || event.ctrlKey || event.shiftKey || event.metaKey) return;
    event.preventDefault();
    show(visible.indexOf(link.closest('article')));
    viewer.showModal();
  });

  for (const button of viewer.querySelectorAll('[data-step]')) {
    button.addEventListener('click', () => show(index + Number(button.dataset.step)));
  }
  viewer.querySelector('[data-close]').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target !== viewer) return;
    const box = viewer.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) viewer.close();
  });
  // WebKit can move focus outside the dialog after a pointer click.
  document.addEventListener('keydown', event => {
    if (!viewer.open || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(index + (event.key === 'ArrowLeft' ? -1 : 1));
  }, true);

  // Leave vertical panning and pinch zoom to the browser.
  let start;
  image.addEventListener('touchstart', event => {
    start = event.touches.length === 1 && !(window.visualViewport?.scale > 1)
      ? event.touches[0] : null;
  }, { passive: true });
  image.addEventListener('touchcancel', () => { start = null; });
  image.addEventListener('touchend', event => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(index + (dx < 0 ? 1 : -1));
  }, { passive: true });
})();
