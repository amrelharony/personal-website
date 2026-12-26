// Turns the book covers on the page into live 3D books and wires the "Open in 3D"
// buttons. The flat covers stay for anyone webgl-ready.js says no to.
import { calm, comfortable, possible, strained } from './webgl-ready.js';

const buttons = document.querySelectorAll('[data-book-open]');
if (buttons.length && possible()) {
  for (const button of buttons) button.hidden = false;
  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-book-open]');
    if (!button || button.getAttribute('aria-busy')) return;
    button.setAttribute('aria-busy', 'true');
    try {
      (await import('./book-viewer.js')).openBook(button.dataset.bookOpen, button);
    } catch (error) {
      console.warn('3D book viewer unavailable.', error);
    } finally {
      button.removeAttribute('aria-busy');
    }
  });
}

const arts = [...document.querySelectorAll('[data-book-art]')];
if (arts.length) {
  let shelf = null, starting = false;
  const start = async () => {
    if (shelf || starting || !comfortable()) return;
    starting = true;
    try {
      const made = await (await import('./book-shelf-3d.js')).createShelf(arts);
      if (calm.matches || strained()) made.dispose(); else shelf = made;
    } catch (error) {
      console.warn('3D book shelf unavailable, keeping the flat covers.', error);
    } finally {
      starting = false;
    }
  };
  const stop = () => { shelf?.dispose(); shelf = null; };
  calm.addEventListener('change', () => calm.matches ? stop() : start());
  new MutationObserver(() => { if (strained()) stop(); }).observe(document.body, { attributeFilter: ['class'] });
  const soon = () => new IntersectionObserver((entries, seen) => {
    if (!entries.some(e => e.isIntersecting)) return;
    seen.disconnect();
    // Keep a still cover or portrait until the reader interacts.
    const target = arts[0].closest('.shelf, .book-shelf, section') || arts[0].parentElement;
    const interested = () => {
      target.removeEventListener('pointerenter', interested);
      target.removeEventListener('focusin', interested);
      target.removeEventListener('pointerdown', interested);
      (window.requestIdleCallback || (fn => setTimeout(fn, 300)))(start, { timeout: 2500 });
    };
    target.addEventListener('pointerenter', interested);
    target.addEventListener('focusin', interested);
    target.addEventListener('pointerdown', interested, {passive:true});
    if (target.matches(':hover, :focus-within')) interested();
  }, { rootMargin: '300px' }).observe(arts[0]);
  if (document.readyState === 'complete') soon(); else addEventListener('load', soon, { once: true });
}
