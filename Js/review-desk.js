// Shows the review calculator's answer as a desk of sheets and trays.
// The calculator works without it, so nothing is downloaded until the desk is
// close to the screen, and never for data saving, weak devices or missing WebGL.
import { calm, comfortable, possible, strained } from './webgl-ready.js';
import { planDay } from './review-plan.js';

const form = document.getElementById('review-form');
const figure = document.getElementById('review-desk');
const view = figure.querySelector('.desk-view'), note = figure.querySelector('figcaption');
const small = matchMedia('(max-width: 40rem)');
const able = () => possible() && !strained() && !navigator.connection?.saveData && !(navigator.deviceMemory < 3);
const theme = () => document.documentElement.dataset.amrTheme === 'dark' ? 'dark' : 'light';

const number = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });
const brief = new Intl.NumberFormat('en', { maximumFractionDigits: 1, notation: 'compact' });
const amount = (value, one, many = one + 's') => number.format(value) + ' ' + (number.format(value) === '1' ? one : many);
const time = hours => hours < .995 ? amount(hours * 60, 'minute') : amount(hours, 'hour');
const label = tray => (tray.late ? '+' : '') + (tray.until < .995 ? number.format(tray.until * 60) + ' min' : brief.format(tray.until) + ' h');

function read() {
  if (!form.matches(':valid')) return null;
  return Object.fromEntries(['cases', 'minutes', 'exceptions', 'extra', 'hours'].map(name => [name, form.elements.namedItem(name).valueAsNumber]));
}

function describe(values, plan) {
  const { minutes, exceptions, extra, hours } = values;
  const words = [`Each tray holds ${time(plan.unit)} of checking.`];
  const late = plan.trays.filter(tray => tray.late).length, team = plan.trays.length - late;
  if (team) words.push(`${team > 1 ? 'Green trays are' : 'The green tray is'} the team’s ${time(hours)}.`);
  words.push(late ? `${late > 1 ? 'Orange trays with a plus sign are' : 'The orange tray with a plus sign is'} work that doesn’t fit in the day.` : 'All the work fits in the day.');
  if (plan.share > 1.01) words.push(`One sheet stands for about ${amount(plan.share, 'case')}.`);
  if (exceptions > 0 && exceptions < 100 && extra > 0) {
    const part = exceptions * (minutes + extra) / (minutes + exceptions / 100 * extra);
    words.push(`The thick gold sheets need extra work. They are ${number.format(exceptions)}% of the cases and ${Math.round(part)}% of the time.`);
  }
  return words.join(' ');
}

let desk = null, starting = false, gaveUp = false;

async function start() {
  if (desk || starting || gaveUp) return;
  if (!able()) { figure.hidden = true; return; }
  starting = true;
  try {
    const compact = small.matches;
    const { createDesk } = await import('./review-desk-3d.js');
    // Tray labels are drawn once, so wait for the page's own typeface.
    await document.fonts?.load('700 40px Inter').catch(() => {});
    if (compact === small.matches) desk = run(compact, createDesk);
  } catch (error) {
    gaveUp = figure.hidden = true;
    console.warn('3D review desk unavailable, the calculator still works.', error);
  } finally {
    starting = false;
  }
  if (!desk && !gaveUp) start();
}

function run(compact, createDesk) {
  const canvas = document.createElement('canvas');
  const scene = createDesk(canvas, { theme: theme(), compact });
  const off = new AbortController();
  const on = (target, type, fn) => target.addEventListener(type, fn, { signal: off.signal, passive: true });
  const goal = { x: 0, y: 0 };
  let animate = comfortable(), visible = false, dealt = false, frame = 0, last = 0, late = 0, timer = 0;

  function draw(now) {
    frame = 0;
    if (!dealt) return;
    // On a slow device, show the answer without the flight.
    if (last && now - last > 70) late += (now - last) / 70;
    if (late > 9) animate = false;
    const moves = animate && !calm.matches;
    let turning = false;
    for (const k in goal) {
      scene.state[k] += (goal[k] - scene.state[k]) * (moves ? .1 : 1);
      if (Math.abs(goal[k] - scene.state[k]) > .003) turning = true;
    }
    const busy = scene.render(now, moves);
    last = busy || turning ? now : 0;
    if (moves && (busy || turning) && visible && !document.hidden) wake();
  }
  function wake() { frame ||= requestAnimationFrame(draw); }

  function deal() {
    const values = read();
    if (!values) return;
    const plan = planDay(values);
    note.textContent = describe(values, plan);
    if (!visible && !dealt) return;
    dealt = true;
    scene.show(plan, plan.trays.map(label), performance.now(), animate && !calm.matches && visible);
    wake();
  }

  on(form, 'review', () => { clearTimeout(timer); timer = setTimeout(deal, 120); });
  on(view, 'pointermove', e => {
    if (e.pointerType === 'touch' || !animate || calm.matches) return;
    const box = view.getBoundingClientRect();
    goal.x = (e.clientX - box.left) / box.width * 2 - 1;
    goal.y = 1 - (e.clientY - box.top) / box.height * 2;
    wake();
  });
  on(view, 'pointerleave', () => { goal.x = goal.y = 0; wake(); });
  on(document, 'visibilitychange', wake);
  on(canvas, 'webglcontextlost', () => { gaveUp = figure.hidden = true; stop(); });
  const sight = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !dealt) deal(); else if (visible) wake();
  }, { threshold: .3 });
  const layout = new ResizeObserver(() => {
    if (!view.clientWidth) return;
    scene.resize(view.clientWidth, view.clientHeight, Math.min(devicePixelRatio || 1, 2));
    // Redraw at once, or the resized canvas is blank until the next frame.
    if (dealt) scene.render(performance.now(), animate && !calm.matches);
  });
  const themes = new MutationObserver(() => { scene.setTheme(theme()); wake(); });
  view.replaceChildren(canvas);
  layout.observe(view);
  sight.observe(view);
  themes.observe(document.documentElement, { attributeFilter: ['data-amr-theme'] });
  deal();

  return () => {
    off.abort();
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    for (const observer of [sight, layout, themes]) observer.disconnect();
    canvas.remove();
    scene.dispose();
  };
}

function stop() {
  desk?.();
  desk = null;
}

if (able()) {
  // Take up the space straight away, so the page doesn't jump when the desk arrives.
  figure.hidden = false;
  small.addEventListener('change', () => { stop(); start(); });
  new IntersectionObserver((entries, seen) => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    seen.disconnect();
    start();
  }, { rootMargin: '500px' }).observe(figure);
}
