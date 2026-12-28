// The four books in 3D at the top of /books. A tap opens a book's preview, the same one
// its "Open in 3D" button below opens.
import { hostScene, tell, theme, whenNear } from './scene-host.js';

const figure = document.getElementById('book-stand'), view = figure.querySelector('.stand-view');
const button = id => document.querySelector(`[data-book-open="${id}"]`);

whenNear(figure, async () => {
  await new Promise(resolve => {
    const signal = new AbortController();
    const ready = () => { signal.abort(); resolve(); };
    for (const kind of ['pointerenter','pointerdown','focusin']) {
      figure.addEventListener(kind, ready, { signal:signal.signal, passive:true });
    }
    if (figure.matches(':hover, :focus-within')) ready();
  });
  tell(figure, 'loading');
  const canvas = document.createElement('canvas');
  const { createStand } = await import('./book-stand-3d.js');
  const scene = await createStand(canvas, { theme: theme() });
  const host = hostScene(figure, view, canvas, scene, scene.enter);
  figure.querySelector('figcaption').textContent = 'Pick a book to look inside.';
  const point = id => { view.style.cursor = id ? 'pointer' : ''; if (scene.point(id)) host.wake(); };
  host.on(view, 'pointermove', e => { if (e.pointerType !== 'touch') point(scene.hit(...host.place(e))); });
  host.on(view, 'pointerleave', () => point());
  host.on(view, 'click', e => {
    const id = scene.hit(...host.place(e));
    if (!id) return;
    point(id);
    button(id)?.click();
  });
}, true);
