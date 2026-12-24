// The podcast's two voices in 3D on the homepage. The podcast's own text and links are below it.
import { hostScene, theme, whenNear } from './scene-host.js';

const figure = document.getElementById('voices'), view = figure.querySelector('.voices-view');

whenNear(figure, async () => {
  const canvas = document.createElement('canvas');
  const { createVoices } = await import('./voices-3d.js');
  await document.fonts?.load('600 40px Inter').catch(() => {});
  const scene = createVoices(canvas, { theme: theme(), names: ['Banker', 'Engineer'] });
  const host = hostScene(figure, view, canvas, scene, scene.enter);
  // A microphone starts the conversation with its own speaker. The sound swells under a mouse.
  host.on(view, 'click', e => {
    const [x, y] = host.place(e), mic = scene.hit(x, y);
    if (host.moving()) scene.talk(performance.now(), mic < 0 ? Number(x > .5) : mic);
    host.wake();
  });
  host.on(view, 'pointermove', e => {
    if (e.pointerType === 'touch' || !host.moving()) return;
    scene.feel(host.place(e)[0]);
    host.wake();
  });
  host.on(view, 'pointerleave', () => { scene.feel(null); host.wake(); });
});
