// Runs a 3D scene inside a page: loads it when it gets close to the screen, draws only
// while something moves, and follows the size and theme of the page.
//
// A scene has state, resize(), setTheme(), dispose() and render(), which draws one frame
// and says whether anything is still moving.
import { calm, comfortable, possible, strained } from './webgl-ready.js';

export const theme = () => document.documentElement.dataset.amrTheme === 'dark' ? 'dark' : 'light';
const able = () => possible() && !strained() && !navigator.connection?.saveData && !(navigator.deviceMemory < 3);

// Shows the figure and calls start once it is near. Leaves it hidden for data saving, weak devices or missing WebGL.
export function whenNear(figure, start) {
  if (!able()) return;
  // Take up the space straight away, so the page doesn't jump when the scene arrives.
  figure.hidden = false;
  new IntersectionObserver((entries, seen) => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    seen.disconnect();
    // Let the page finish loading first.
    const ready = document.readyState === 'complete' ? Promise.resolve() : new Promise(done => addEventListener('load', done, { once: true }));
    ready.then(start).catch(error => {
      figure.hidden = true;
      console.warn('3D scene unavailable, the page still works.', error);
    });
  }, { rootMargin: '600px' }).observe(figure);
}

export function hostScene(figure, view, canvas, scene, enter) {
  const off = new AbortController();
  const on = (target, type, fn) => target.addEventListener(type, fn, { signal: off.signal, passive: true });
  const lean = { x: 0, y: 0 };
  let animate = comfortable(), visible = false, entered = false, frame = 0, last = 0, late = 0;
  const moves = () => animate && !calm.matches;

  function draw(now) {
    frame = 0;
    if (!entered) return;
    // On a slow device, skip to the end of every movement.
    if (last && now - last > 70) late += (now - last) / 70;
    if (late > 9) animate = false;
    let leaning = false;
    for (const k in lean) {
      scene.state[k] += (lean[k] - scene.state[k]) * (moves() ? .1 : 1);
      if (Math.abs(lean[k] - scene.state[k]) > .003) leaning = true;
    }
    const busy = scene.render(now, moves());
    last = busy || leaning ? now : 0;
    if (last && moves() && visible && !document.hidden) wake();
  }
  function wake() { if (!off.signal.aborted) frame ||= requestAnimationFrame(draw); }
  // A pointer's place in the view, as fractions from its top left.
  const place = e => { const box = view.getBoundingClientRect(); return [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height]; };

  on(view, 'pointermove', e => {
    if (e.pointerType === 'touch' || !moves()) return;
    const [x, y] = place(e);
    lean.x = x * 2 - 1; lean.y = 1 - y * 2;
    wake();
  });
  on(view, 'pointerleave', () => { lean.x = lean.y = 0; wake(); });
  on(document, 'visibilitychange', wake);
  on(canvas, 'webglcontextlost', () => {
    figure.hidden = true;
    off.abort();
    cancelAnimationFrame(frame);
    for (const observer of [sight, layout, themes]) observer.disconnect();
    scene.dispose();
  });
  const sight = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !entered) { entered = true; enter(performance.now(), moves()); }
    if (visible) wake();
  }, { threshold: .4 });
  const layout = new ResizeObserver(() => {
    if (!view.clientWidth || off.signal.aborted) return;
    scene.resize(view.clientWidth, view.clientHeight, Math.min(devicePixelRatio || 1, 2));
    // Redraw at once, or the resized canvas is blank until the next frame.
    if (entered) scene.render(performance.now(), moves());
  });
  const themes = new MutationObserver(() => { scene.setTheme(theme()); wake(); });
  view.replaceChildren(canvas);
  layout.observe(view);
  sight.observe(view);
  themes.observe(document.documentElement, { attributeFilter: ['data-amr-theme'] });
  // live: whether the scene has been seen yet. moving: whether a change should be animated.
  return { on, wake, place, live: () => entered && !off.signal.aborted, moving: () => moves() && visible };
}
