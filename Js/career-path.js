// The 3D steps above the career timeline. The timeline holds the full story, so
// nothing is downloaded until the steps are close to the screen, and never for
// data saving, weak devices or missing WebGL.
import { calm, comfortable, possible, strained } from './webgl-ready.js';

const figure = document.getElementById('career-path');
const view = figure.querySelector('.path-view');
const buttons = [...figure.querySelectorAll('.path-years button')], captions = [...figure.querySelectorAll('.path-captions > p')];
const able = () => possible() && !strained() && !navigator.connection?.saveData && !(navigator.deviceMemory < 3);
const theme = () => document.documentElement.dataset.amrTheme === 'dark' ? 'dark' : 'light';
let chosen = buttons.length - 1, move = () => {};

function choose(index) {
  if (!buttons[index]) return;
  chosen = index;
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  captions.forEach((caption, i) => { caption.hidden = i !== index; });
  move();
}
buttons.forEach((button, i) => { button.onclick = () => choose(i); });

async function start() {
  try {
    const canvas = document.createElement('canvas');
    const { createPath } = await import('./career-path-3d.js');
    // The years are drawn once, so wait for the page's own typeface.
    await document.fonts?.load('600 40px "Source Serif 4"').catch(() => {});
    run(canvas, await createPath(canvas));
  } catch (error) {
    figure.hidden = true;
    console.warn('3D career steps unavailable, the timeline still works.', error);
  }
}

function run(canvas, scene) {
  const off = new AbortController();
  const on = (target, type, fn) => target.addEventListener(type, fn, { signal: off.signal, passive: true });
  const goal = { x: 0, y: 0 };
  let animate = comfortable(), visible = false, entered = false, frame = 0, last = 0, late = 0, press = null;
  const moves = () => animate && !calm.matches;

  function draw(now) {
    frame = 0;
    if (!entered) return;
    // On a slow device, show him where he was going without the walk.
    if (last && now - last > 70) late += (now - last) / 70;
    if (late > 9) animate = false;
    let turning = false;
    for (const k in goal) {
      scene.state[k] += (goal[k] - scene.state[k]) * (moves() ? .1 : 1);
      if (Math.abs(goal[k] - scene.state[k]) > .003) turning = true;
    }
    const busy = scene.render(now, moves());
    last = busy || turning ? now : 0;
    if (last && moves() && visible && !document.hidden) wake();
  }
  function wake() { frame ||= requestAnimationFrame(draw); }

  move = () => {
    if (!entered) return;
    scene.go(chosen, performance.now(), moves() && visible);
    wake();
  };
  const place = e => { const box = view.getBoundingClientRect(); return [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height]; };
  on(view, 'pointerdown', e => { if (e.isPrimary && e.button === 0) press = { x: e.clientX, y: e.clientY }; });
  on(view, 'pointerup', e => {
    if (!press || !e.isPrimary) return;
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    press = null;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) choose(chosen + (dx < 0 ? 1 : -1));
    else if (Math.hypot(dx, dy) < 8) choose(scene.stepAt(...place(e)));
  });
  on(view, 'pointercancel', () => { press = null; });
  on(view, 'pointermove', e => {
    if (e.pointerType === 'touch') return;
    const [x, y] = place(e);
    view.style.cursor = scene.stepAt(x, y) < 0 ? '' : 'pointer';
    if (!moves()) return;
    goal.x = x * 2 - 1; goal.y = 1 - y * 2;
    wake();
  });
  on(view, 'pointerleave', () => { goal.x = goal.y = 0; wake(); });
  on(document, 'visibilitychange', wake);
  on(canvas, 'webglcontextlost', () => {
    figure.hidden = true;
    off.abort();
    cancelAnimationFrame(frame);
    for (const observer of [sight, layout, themes]) observer.disconnect();
    move = () => {};
    scene.dispose();
  });

  const sight = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !entered) {
      entered = true;
      scene.enter(performance.now(), moves());
      if (chosen !== buttons.length - 1) move();
    }
    if (visible) wake();
  }, { threshold: .45 });
  const layout = new ResizeObserver(() => {
    if (!view.clientWidth) return;
    scene.resize(view.clientWidth, view.clientHeight, Math.min(devicePixelRatio || 1, 2));
    // Redraw at once, or the resized canvas is blank until the next frame.
    if (entered) scene.render(performance.now(), moves());
  });
  const themes = new MutationObserver(() => { scene.setTheme(theme()); wake(); });
  scene.setLabels(buttons.map(button => button.textContent), theme());
  view.replaceChildren(canvas);
  layout.observe(view);
  sight.observe(view);
  themes.observe(document.documentElement, { attributeFilter: ['data-amr-theme'] });
}

if (able()) {
  // Take up the space straight away, so the page doesn't jump when the steps arrive.
  figure.hidden = false;
  new IntersectionObserver((entries, seen) => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    seen.disconnect();
    start();
  }, { rootMargin: '600px' }).observe(figure);
}
