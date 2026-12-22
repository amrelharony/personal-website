// Turns the still artwork around the homepage portrait into a live 3D scene.
// The still stays for reduced motion, data saving, weak devices and browsers
// without hardware WebGL, and nothing else is downloaded for them.
const host = document.getElementById('heroScene');
const portrait = document.getElementById('pfw');
const flip = document.getElementById('fc');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const small = matchMedia('(max-width: 730px)');
const REST = 5000; // Drifting stops this long after the last interaction.
let live = null, starting = false, gaveUp = false;

const theme = () => document.documentElement.dataset.amrTheme === 'dark' ? 'dark' : 'light';
const strained = () => document.body.matches('.perf-serious, .perf-critical');

function capable() {
  if (calm.matches || gaveUp || strained() || navigator.connection?.saveData || navigator.deviceMemory < 3) return false;
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return !!gl;
}

async function start() {
  if (live || starting || !capable()) return;
  starting = true;
  let scene;
  try {
    const compact = small.matches;
    const canvas = document.createElement('canvas');
    const { createScene } = await import('./hero-scene-3d.js');
    scene = await createScene(canvas, { compact, theme: theme() });
    // Preferences or the layout may have changed during the download.
    if (calm.matches || compact !== small.matches) scene.dispose();
    else live = run(scene, canvas, compact);
  } catch (error) {
    gaveUp = true;
    scene?.dispose();
    console.warn('Hero scene unavailable, keeping the still image.', error);
  } finally {
    starting = false;
  }
  if (!live && !gaveUp && !calm.matches) start();
}

function stop() {
  live?.();
  live = null;
}

function run(scene, canvas, compact) {
  const off = new AbortController();
  const on = (target, type, fn) => target.addEventListener(type, fn, { signal: off.signal, passive: true });
  const { state } = scene;
  const goal = { x: 0, y: 0, away: 0 };
  let pointerX = 0, pointerY = 0, awakeUntil = 0, energy = 0, clock = 0;
  let frame = 0, last = 0, visible = false, slow = 0, counted = 0, elapsed = 0, ratio = Math.min(devicePixelRatio || 1, 2);

  function size() {
    const width = host.clientWidth, height = host.clientHeight;
    if (!width || !height) return;
    scene.resize(width, height, ratio);
    scene.render(clock, energy);
  }
  function wake() {
    awakeUntil = performance.now() + REST;
    if (!frame && visible && !document.hidden) { last = 0; frame = requestAnimationFrame(tick); }
  }
  function aim() {
    // Scrolling tilts the view as well, which is the only depth cue on a phone.
    const box = portrait.getBoundingClientRect();
    const scroll = (box.top + box.height / 2) / innerHeight - .45;
    goal.x = pointerX;
    goal.y = Math.max(-1, Math.min(1, pointerY + scroll * .9));
    wake();
  }
  function tick(now) {
    frame = 0;
    const gap = last ? now - last : 16;
    last = now;
    const dt = Math.min(gap, 50) / 1000;
    const ease = 1 - Math.exp(-dt * 5);
    for (const k in goal) state[k] += (goal[k] - state[k]) * ease;
    const awake = now < awakeUntil;
    energy += ((awake ? 1 : 0) - energy) * (1 - Math.exp(-dt * 1.6));
    clock += dt;
    scene.render(clock, energy);

    // When frames run late, halve the resolution, then fall back to the still.
    counted++;
    elapsed += gap;
    if (gap > 45) slow++;
    if (counted === 60 || elapsed > 2000) {
      if (slow > counted / 2) {
        if (ratio === 1 || elapsed / counted > 90) { gaveUp = true; return stop(); }
        ratio = 1;
        size();
      }
      counted = slow = elapsed = 0;
    }
    const settling = energy > .004 || Object.keys(goal).some(k => Math.abs(goal[k] - state[k]) > .002);
    if (visible && !document.hidden && (awake || settling)) frame = requestAnimationFrame(tick);
  }

  if (!compact) on(window, 'pointermove', e => {
    if (e.pointerType === 'touch') return;
    const box = portrait.getBoundingClientRect();
    pointerX = Math.max(-1, Math.min(1, (e.clientX - box.left - box.width / 2) / (innerWidth / 2)));
    pointerY = Math.max(-1, Math.min(1, -(e.clientY - box.top - box.height / 2) / innerHeight));
    // The same point in portrait units, so an object can answer the pointer.
    state.px = (e.clientX - box.left - box.width / 2) * 364 / box.width;
    state.py = -(e.clientY - box.top - box.height / 2) * 364 / box.height;
    aim();
  });
  on(window, 'scroll', () => { if (visible) aim(); });
  on(document, 'visibilitychange', wake);
  on(canvas, 'webglcontextlost', () => { gaveUp = true; stop(); });

  const sight = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); });
  const layout = new ResizeObserver(size);
  const themes = new MutationObserver(() => { scene.setTheme(theme()); scene.render(clock, energy); });
  const flips = new MutationObserver(() => { goal.away = flip.classList.contains('flipped') ? 1 : 0; wake(); });
  const load = new MutationObserver(() => { if (strained()) stop(); });

  goal.away = flip.classList.contains('flipped') ? 1 : 0;
  size();
  host.replaceChildren(canvas);
  host.classList.add('live');
  sight.observe(host);
  layout.observe(host);
  themes.observe(document.documentElement, { attributeFilter: ['data-amr-theme'] });
  flips.observe(flip, { attributeFilter: ['class'] });
  load.observe(document.body, { attributeFilter: ['class'] });

  return () => {
    off.abort();
    cancelAnimationFrame(frame);
    for (const observer of [sight, layout, themes, flips, load]) observer.disconnect();
    host.classList.remove('live');
    canvas.remove();
    scene.dispose();
  };
}

if (host && portrait && flip) {
  calm.addEventListener('change', () => calm.matches ? stop() : start());
  small.addEventListener('change', () => { stop(); start(); });
  // Wait for the page itself, then for a quiet moment with the hero on screen.
  const soon = () => new IntersectionObserver((entries, seen) => {
    if (!entries.some(e => e.isIntersecting)) return;
    seen.disconnect();
    (window.requestIdleCallback || (fn => setTimeout(fn, 300)))(start, { timeout: 2500 });
  }).observe(host);
  if (document.readyState === 'complete') soon(); else addEventListener('load', soon, { once: true });
}
