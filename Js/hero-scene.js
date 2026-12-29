// Puts a live 3D scene around Amr's portrait. On the homepage it takes over from still artwork,
// and on /mentoring and /ar from the plain photo.
// The still stays for reduced motion, data saving, weak devices and browsers
// without hardware WebGL, and nothing else is downloaded for them.
// With a mouse the scene starts when it reaches the portrait. Phones and tablets
// have nothing to hover with, so there it starts by itself and keeps moving.
import { calm, comfortable, exhausted, strained } from './webgl-ready.js';

const host = document.querySelector('.hero-scene');
const portrait = host?.parentElement;
const flip = document.getElementById('fc');
const small = matchMedia('(max-width: 730px)'), touch = matchMedia('(hover: none)');
const alone = () => small.matches || touch.matches;
// Unless the visitor asked Amr to keep still, see Js/amr-sprite.js.
const lively = () => alone() && !document.documentElement.classList.contains('amr-still');
const REST = 5000; // Drifting stops this long after the last interaction.
let live = null, starting = false, wanted = false, gaveUp = false;
let covered = !!document.querySelector('#introOverlay.active'); // The intro draws the same things and ends on the still.

const theme = () => document.documentElement.dataset.amrTheme === 'dark' ? 'dark' : 'light';

const tired = () => alone() ? exhausted() : strained();
const capable = () => !gaveUp && comfortable(tired);

async function start() {
  wanted = true;
  if (live || starting || covered || !capable()) return;
  starting = true;
  let scene;
  try {
    const compact = small.matches;
    const canvas = document.createElement('canvas');
    const { createScene } = await import('./hero-scene-3d.js');
    scene = await createScene(canvas, { compact, theme: theme(), kind: host.dataset.kind, mirror: document.dir === 'rtl' });
    // Preferences or the layout may have changed during the download.
    if (!wanted || covered || calm.matches || compact !== small.matches) scene.dispose();
    else live = run(scene, canvas, compact);
  } catch (error) {
    gaveUp = true;
    scene?.dispose();
    console.warn('Hero scene unavailable, keeping the still image.', error);
  } finally {
    starting = false;
  }
  if (!live && wanted && !gaveUp && !calm.matches) start();
}

function stop() {
  wanted = false;
  live?.();
  live = null;
}

function run(scene, canvas, compact) {
  const off = new AbortController();
  const on = (target, type, fn) => target.addEventListener(type, fn, { signal: off.signal, passive: true });
  const { state } = scene;
  const goal = { x: 0, y: 0, away: 0 }, flipped = () => Number(!!flip?.classList.contains('flipped')); // Only the homepage portrait has a QR code on its back.
  let pointerX = 0, pointerY = 0, pointedUntil = 0, awakeUntil = 0, energy = 0, clock = 0;
  let frame = 0, last = 0, seen = 0, visible = false, slow = 0, counted = 0, elapsed = 0, ratio = Math.min(devicePixelRatio || 1, 2);

  function size() {
    const width = host.clientWidth, height = host.clientHeight;
    if (!width || !height) return;
    scene.resize(width, height, ratio);
    scene.render(clock, energy);
  }
  function wake() {
    awakeUntil = performance.now() + REST;
    if (!frame && visible && !document.hidden) { last = seen = 0; frame = requestAnimationFrame(tick); }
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
    const late = seen ? now - seen : 16;
    seen = now;
    // Half the frames are enough while it moves by itself. Those left out don't count as late.
    if (state.lively && now > awakeUntil && last && now - last < 30) { frame = requestAnimationFrame(tick); return; }
    const gap = last ? now - last : 16;
    last = now;
    const dt = Math.min(gap, 50) / 1000;
    const ease = 1 - Math.exp(-dt * 5);
    // Without a pointer the view sways slowly, and rests while the QR code is showing.
    if (state.lively && now > pointedUntil) goal.x = Math.sin(clock * .6) * .4 * (1 - goal.away);
    for (const k in goal) state[k] += (goal[k] - state[k]) * ease;
    const awake = state.lively || now < awakeUntil;
    energy += ((awake ? 1 : 0) - energy) * (1 - Math.exp(-dt * 1.6));
    clock += dt;
    scene.render(clock, energy);

    // When frames run late, halve the resolution, then fall back to the still.
    counted++;
    elapsed += late;
    if (late > 45) slow++;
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
    pointedUntil = performance.now() + REST;
    const box = portrait.getBoundingClientRect();
    pointerX = Math.max(-1, Math.min(1, (e.clientX - box.left - box.width / 2) / (innerWidth / 2)));
    pointerY = Math.max(-1, Math.min(1, -(e.clientY - box.top - box.height / 2) / innerHeight));
    // The same point in portrait units, so an object can answer the pointer.
    state.px = (e.clientX - box.left - box.width / 2) * 364 / box.width;
    state.py = -(e.clientY - box.top - box.height / 2) * 364 / box.height;
    aim();
  });
  on(window, 'scroll', () => { if (visible) aim(); });
  // The time in the background is not a late frame.
  on(document, 'visibilitychange', () => { last = seen = 0; wake(); });
  on(canvas, 'webglcontextlost', () => { gaveUp = true; stop(); });

  const sight = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); });
  const layout = new ResizeObserver(size);
  const themes = new MutationObserver(() => { scene.setTheme(theme()); scene.render(clock, energy); });
  const flips = new MutationObserver(() => { goal.away = flipped(); wake(); });
  const load = new MutationObserver(() => { if (tired()) stop(); });

  goal.away = flipped();
  state.lively = lively();
  size();
  host.replaceChildren(canvas);
  host.classList.add('live');
  sight.observe(host);
  layout.observe(host);
  themes.observe(document.documentElement, { attributeFilter: ['data-amr-theme'] });
  if (flip) flips.observe(flip, { attributeFilter: ['class'] });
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

if (host) {
  calm.addEventListener('change', () => calm.matches ? stop() : start());
  small.addEventListener('change', () => { stop(); start(); });
  addEventListener('amr:still', () => { if (!alone()) return; stop(); if (lively()) start(); });
  addEventListener('amr:intro', e => {
    const again = wanted;
    covered = e.detail.playing;
    if (covered) { stop(); wanted = again; } else if (again) start();
  });
  // The intro never came, and its sky has given up, see Css/style.css.
  if (covered) document.getElementById('introOverlay').addEventListener('animationend', e => {
    if (e.animationName !== 'intro-gives-up') return;
    covered = false;
    if (wanted) start();
  });
  // Wait for the page itself, then for a quiet moment with the hero on screen.
  const soon = () => new IntersectionObserver((entries, seen) => {
    if (!entries.some(e => e.isIntersecting)) return;
    seen.disconnect();
    const begin = () => (window.requestIdleCallback || (fn => setTimeout(fn, 300)))(start, { timeout: 2500 });
    if (lively()) return begin();
    // Keep a still cover or portrait until the reader interacts.
    const target = portrait;
    const interested = () => {
      target.removeEventListener('pointerenter', interested);
      target.removeEventListener('focusin', interested);
      target.removeEventListener('pointerdown', interested);
      begin();
    };
    target.addEventListener('pointerenter', interested);
    target.addEventListener('focusin', interested);
    target.addEventListener('pointerdown', interested, {passive:true});
    if (target.matches(':hover, :focus-within')) interested();
  }).observe(host);
  if (document.readyState === 'complete') soon(); else addEventListener('load', soon, { once: true });
}
