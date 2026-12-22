// The 3D steps above the career timeline. The timeline holds the full story.
import { hostScene, theme, whenNear } from './scene-host.js';

const figure = document.getElementById('career-path');
const view = figure.querySelector('.path-view');
const buttons = [...figure.querySelectorAll('.path-years button')], captions = [...figure.querySelectorAll('.path-captions > p')];
let chosen = buttons.length - 1, move = () => {};

function choose(index) {
  if (!buttons[index]) return;
  chosen = index;
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  captions.forEach((caption, i) => { caption.hidden = i !== index; });
  move();
}
buttons.forEach((button, i) => { button.onclick = () => choose(i); });

whenNear(figure, async () => {
  const canvas = document.createElement('canvas');
  const { createPath } = await import('./career-path-3d.js');
  // The years are drawn once, so wait for the page's own typeface.
  await document.fonts?.load('600 40px "Source Serif 4"').catch(() => {});
  const scene = await createPath(canvas);
  scene.setLabels(buttons.map(button => button.textContent), theme());
  const host = hostScene(figure, view, canvas, scene, (now, animate) => {
    scene.enter(now, animate);
    if (chosen !== buttons.length - 1) move();
  });
  move = () => {
    if (!host.live()) return;
    scene.go(chosen, performance.now(), host.moving());
    host.wake();
  };

  let press = null;
  host.on(view, 'pointerdown', e => { if (e.isPrimary && e.button === 0) press = { x: e.clientX, y: e.clientY }; });
  host.on(view, 'pointercancel', () => { press = null; });
  host.on(view, 'pointerup', e => {
    if (!press || !e.isPrimary) return;
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    press = null;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) choose(chosen + (dx < 0 ? 1 : -1));
    else if (Math.hypot(dx, dy) < 8) choose(scene.stepAt(...host.place(e)));
  });
  host.on(view, 'pointermove', e => {
    if (e.pointerType !== 'touch') view.style.cursor = scene.stepAt(...host.place(e)) < 0 ? '' : 'pointer';
  });
});
