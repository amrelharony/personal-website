// The intro of the homepage. A new visitor sees it once, and the Play intro button in the footer and the
// terminal command "intro" play it again. Whether it starts by itself is decided by data-plays on #introOverlay
// in _index.html: "first-visit", or "button" to leave it to the button.
//
// It shows Cairo at this hour, in the weather that the site knows, through the arch of the homepage portrait.
// The film itself is in Js/intro-3d.js. Until that has loaded, the sky and the greeting are plain HTML, and if it can't
// load or takes too long, the sky closes around the portrait instead. Any key, scroll or tap ends it.
import { calm, comfortable, possible } from './webgl-ready.js';

const overlay = document.getElementById('introOverlay'), button = document.getElementById('playIntro');
const HOURS = ['morning', 'midday', 'dusk', 'night'], WEATHERS = { clear: 'Clear sky', cloud: 'Cloudy', rain: 'Rain', storm: 'Storm' };
const GREETINGS = { morning: 'Good morning from', midday: 'Good afternoon from', dusk: 'Good evening from', night: 'Late night in' };
const PATIENCE = 4000;                       // How long the sky waits for the film, in milliseconds.
const TALL = 504, WIDE = 556, PORTRAIT = 364; // The arch with everything around it, and the portrait in it, in the units of Js/hero-scene-3d.js.
const wait = ms => new Promise(done => setTimeout(done, ms));
const part = (t, from, to) => Math.max(0, Math.min(1, (t - from) / (to - from)));
const glide = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
let playing = null;

function hourInCairo() {
  const hour = +new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', hour: 'numeric', hourCycle: 'h23' }).format();
  return hour < 5 || hour > 20 ? 'night' : hour < 12 ? 'morning' : hour < 17 ? 'midday' : 'dusk';
}
const weatherOf = code => code <= 1 ? 'clear' : code <= 48 ? 'cloud' : code <= 82 ? 'rain' : 'storm';

function make(tag, name, text = '') {
  const e = document.createElement(tag);
  e.className = name;
  e.textContent = text;
  return e;
}

// stand: where the arch is in the window while everything gathers around it. land: where it belongs on the page.
// Both give the middle and the width of the portrait. head is the place of the name in the meantime, title its place on the page.
function places(name) {
  const W = overlay.clientWidth, H = overlay.clientHeight, w = name.offsetWidth, h = name.offsetHeight;
  const photo = document.querySelector('.author-hero .pf').getBoundingClientRect(), title = document.querySelector('.author-hero h1').getBoundingClientRect();
  const land = { x: photo.left + photo.width / 2, y: photo.top + photo.height / 2, width: photo.width };
  // Sideways on a phone the name stands beside the arch, elsewhere above it.
  if (H < 520 && W > H) {
    const k = H * .86 / TALL, scale = Math.min(1.5, W * .36 / w);
    return { W, H, land, title, stand: { x: W * .69, y: H * .5 - 4 * k, width: PORTRAIT * k }, head: { x: W * .23 - w * scale / 2, y: (H - h * scale) / 2, scale } };
  }
  const scale = Math.min(W * .8 / w, H * .14 / h, 1.7), gap = Math.min(30, H * .03), room = H - h * scale - gap;
  const k = Math.min(W * .95 / WIDE, room * .86 / TALL, 2), top = (room - TALL * k) / 2;
  return { W, H, land, title, stand: { x: W / 2 + 18 * k, y: top + h * scale + gap + 248 * k, width: PORTRAIT * k }, head: { x: (W - w * scale) / 2, y: top, scale } };
}

// Three quiet notes, for visitors who turned the sound of the site on. Gives back what ends them early.
function chord(hour, seconds) {
  const audio = window._spatialAudio, context = audio?.getCtx?.();
  if (!context) return;
  const now = context.currentTime, all = context.createGain();
  all.gain.setValueAtTime(0, now);
  all.gain.linearRampToValueAtTime(.024, now + .9);
  all.gain.linearRampToValueAtTime(0, now + seconds);
  all.connect(audio.getMaster() || context.destination);
  for (const step of { morning: [0, 4, 7], midday: [0, 5, 9], dusk: [-3, 0, 5], night: [-3, 0, 4] }[hour]) {
    const note = context.createOscillator();
    note.frequency.value = 261.6 * 2 ** (step / 12);
    note.connect(all);
    note.start(now); note.stop(now + seconds);
  }
  return () => { const t = context.currentTime; all.gain.cancelScheduledValues(t); all.gain.setTargetAtTime(0, t, .06); };
}

// weather is only given to try one out. Otherwise it is the weather that the site knows, with the temperature.
async function play({ hour = hourInCairo(), weather, first = false, began = performance.now() } = {}) {
  const heading = document.querySelector('.author-hero h1');
  if (!heading) return;
  playing?.end();
  const from = scrollY, off = new AbortController();
  const on = (target, type, fn) => target.addEventListener(type, fn, { signal: off.signal, passive: true });
  let film = null, frame = 0, over = false, late = false, hush = null;

  const say = make('p', 'intro-say'), words = make('span', '', GREETINGS[hour] + ' '), canvas = make('canvas', ''), skip = make('button', 'intro-skip', 'Skip intro');
  words.append(make('em', '', 'Cairo'));
  say.append(words);
  skip.type = 'button';
  skip.tabIndex = -1;                        // The keyboard needs no button here, every key ends the intro.
  // The name is a copy of the heading, so it can land on it.
  const name = make('div', 'intro-name');
  for (const child of heading.cloneNode(true).childNodes) name.append(child.cloneNode(true));
  for (const e of name.querySelectorAll('[id]')) e.removeAttribute('id');
  // The page itself is there for screen readers. Only the button is new to them.
  for (const e of [canvas, say, name]) e.setAttribute('aria-hidden', 'true');
  function dress() {
    const like = getComputedStyle(heading);
    for (const k of ['fontFamily', 'fontSize', 'fontWeight', 'letterSpacing', 'lineHeight', 'color']) name.style[k] = like[k];
    for (const [i, e] of heading.querySelectorAll('em').entries()) name.querySelectorAll('em')[i].style.color = getComputedStyle(e).color;
    name.style.width = heading.getBoundingClientRect().width + .5 + 'px';
  }
  dress();
  overlay.dataset.hour = hour;
  overlay.replaceChildren(canvas, say, name, skip);
  overlay.classList.toggle('asked', !first);
  overlay.classList.remove('waiting', 'closing', 'filming');
  overlay.classList.add('active');

  function end() {
    if (over) return;
    over = true;
    off.abort();
    cancelAnimationFrame(frame);
    hush?.();
    film?.dispose();
    overlay.classList.remove('active', 'asked', 'closing', 'filming');
    overlay.style.opacity = '';
    overlay.replaceChildren();
    playing = null;
    dispatchEvent(new CustomEvent('amr:intro', { detail: { playing: false } }));
  }
  const closing = () => over || overlay.classList.contains('closing');
  // It fades in a quarter of a second and stays a little longer, so a second tap doesn't reach the page.
  function close() { if (closing()) return; cancelAnimationFrame(frame); hush?.(); overlay.classList.add('closing'); setTimeout(end, 600); }
  // Out of the way at once. Whoever pressed the button is back where the button is.
  function leave() {
    if (closing()) return;
    if (!first) scrollTo({ top: from, behavior: 'instant' });
    close();
  }
  // The keyboard starts from the top as well, instead of from the button in the footer.
  function focusTop() {
    if (document.activeElement !== button) return;
    const main = document.getElementById('app');
    main.tabIndex = -1; main.style.outline = 'none'; main.focus({ preventScroll: true });
  }
  playing = { end };
  dispatchEvent(new CustomEvent('amr:intro', { detail: { playing: true } }));
  on(overlay, 'click', leave);
  // Release the intro's keyboard and touch handlers before the visitor starts typing.
  on(window, 'amr:chat-open', () => {
    if (!first) scrollTo({ top: from, behavior: 'instant' });
    end();
  });
  on(canvas, 'webglcontextlost', close);
  // Before the page hears of it (capture), because its shortcuts are not meant now. The Enter that started the intro has already passed.
  window.addEventListener('keydown', e => {
    if (/^(?:Shift|Control|Alt|Meta|CapsLock)$/.test(e.key)) return;
    if (e.target.closest?.('.amr-launcher') && (e.key === 'Enter' || e.key === ' ')) return;
    if (!e.ctrlKey && !e.altKey && !e.metaKey && e.key !== 'Tab') {
      e.stopImmediatePropagation();
      if (e.target === button || e.key.length === 1) e.preventDefault();    // Neither scroll nor press the button again.
    }
    if (!e.repeat) leave();
  }, { signal: off.signal, capture: true });
  on(window, 'wheel', e => { if (Math.abs(e.deltaY) > 8 && performance.now() - began > 500) leave(); });
  on(window, 'touchmove', leave);
  on(window, 'beforeprint', end);
  // The page waits at its top behind the sky.
  if (!first) setTimeout(() => { if (!closing()) scrollTo({ top: 0, behavior: 'instant' }); }, calm.matches ? 0 : 260);

  async function load() {
    if (!(first ? comfortable() : possible())) throw new Error('no 3D here');
    const { createIntro, POSTER, TIMES } = await import('./intro-3d.js'), style = getComputedStyle(overlay);
    // On a first visit the site is still asking for the weather. It gets a moment, then the sky is clear.
    for (let i = 0; first && !window._weatherData && i < 8; i++) await wait(80);
    const known = weather ? null : window._weatherData, sort = weather || (known ? weatherOf(known.code) : 'clear');
    if (late || closing()) return;           // Building it takes a moment, and the visitor is already on the page.
    if (known) say.append(make('small', '', Math.round(known.temp) + '°C · ' + WEATHERS[sort]));
    const made = await createIntro(canvas, {
      hour, weather: sort, theme: document.documentElement.dataset.amrTheme === 'dark' ? 'dark' : 'light', compact: matchMedia('(max-width: 730px)').matches,
      page: getComputedStyle(document.body).backgroundColor, sky: [1, 2, 3, 4].map(i => style.getPropertyValue('--sky-' + i).trim()),
    });
    if (late || over) return made.dispose();
    film = made;
    await film.compile();
    return { POSTER, TIMES };
  }
  const loaded = await Promise.race([load().catch(error => console.warn('The intro plays without 3D.', error)), wait(Math.max(1000, began + PATIENCE - performance.now()))]);
  if (closing()) return;
  if (!loaded) { late = true; return fold(); }

  const { POSTER, TIMES } = loaded;
  // Sharp, but never more than about 4.5 million pixels.
  let ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.5e6 / (innerWidth * innerHeight))), spot = null, slow = 0, last = 0, lost = 0;
  function layout() {
    dress();
    spot = places(name);
    film.layout(spot.W, spot.H, ratio, spot);
  }
  layout();
  // A picture takes long when something shows in it for the first time, so draw a few before the clock starts.
  for (const t of [TIMES.pull[1], POSTER, TIMES.photo[1], 0]) {
    film.render(t);
    await wait(0);                                     // A visitor who skips meanwhile gets the page at once.
    if (closing()) return;
  }
  on(window, 'resize', calm.matches ? close : layout);
  overlay.classList.add('filming');

  // The name: on its way from its place above the arch to the heading, far from 0 to 1. Sideways it goes ahead, or the arch would touch it.
  function show(seen, far = 0, ahead = far) {
    const { head, title } = spot, scale = head.scale + (1 - head.scale) * ahead;
    name.style.opacity = seen;
    name.style.transform = `translate(${head.x + (title.left - head.x) * ahead}px, ${head.y + (title.top - head.y) * far + (1 - seen) * 22}px) scale(${scale})`;
  }
  // One picture for visitors who prefer no movement.
  if (calm.matches) {
    say.hidden = true;
    film.render(POSTER);
    show(1);
    await wait(2600);
    if (closing()) return;
    focusTop();
    return close();
  }

  // Some of the time spent waiting counts as the start of the film.
  let t = part(performance.now() - began, 500, 1000) * .45;
  hush = chord(hour, TIMES.fade[1] - t);
  function tick(now) {
    if (over) return;
    const gap = last ? now - last : 16;
    last = now;
    // Wait for a picture that takes long, but not for every one of them, so the film ends on time everywhere.
    const waits = lost < 1200 ? Math.max(0, gap - 100) : 0;
    lost += waits;
    t = Math.min(TIMES.fade[1], t + (gap - waits) / 1000);
    // A device that can't keep up gets fewer pixels.
    slow = gap > 40 ? slow + 1 : Math.max(0, slow - .5);
    if (slow > 8 && ratio > .8) { ratio = Math.min(1, ratio * .7); slow = 0; layout(); }
    // The page may still be moving into place while it loads.
    if (t > TIMES.land[0] - .2) {
      if (scrollY) scrollTo({ top: 0, behavior: 'instant' });
      const { land, title } = places(name); Object.assign(spot.land, land); spot.title = title;
    }
    film.render(t);
    const gone = glide(part(t, TIMES.pull[0], TIMES.pull[0] + .55));
    say.style.opacity = 1 - gone;
    say.style.transform = `translateY(${gone * -7}vh)`;
    show(glide(part(t, TIMES.pull[1] - .75, TIMES.pull[1])), glide(part(t, ...TIMES.land)), glide(part(t, TIMES.land[0] - .1, TIMES.land[1] - .2)));
    skip.style.opacity = 1 - part(t, TIMES.land[0], TIMES.land[0] + .3);
    overlay.style.opacity = 1 - part(t, ...TIMES.fade);
    if (t < TIMES.fade[1]) frame = requestAnimationFrame(tick); else arrive();
  }
  frame = requestAnimationFrame(tick);

  function arrive() {
    end();
    focusTop();
    dispatchEvent(new Event('amr:scene-open'));   // Ask Amr presents the page, see Js/amr-mind.js.
  }

  // Without 3D the sky closes around the portrait while the page appears.
  async function fold() {
    await wait(Math.max(0, 1600 - (performance.now() - began)));
    if (closing()) return;
    if (calm.matches) { focusTop(); return close(); }
    const { land, W, H } = places(name), r = land.width / 2;
    const arch = `inset(${land.y - r}px ${W - land.x - r}px ${H - land.y - r}px ${land.x - r}px round ${r}px ${r}px 14px 14px)`;
    say.style.transition = 'opacity .3s';
    say.style.opacity = skip.style.opacity = 0;
    const folding = overlay.animate([{ clipPath: 'inset(0px round 0px)', opacity: 1, easing: 'cubic-bezier(.6, 0, .2, 1)' }, { clipPath: arch, opacity: 1, offset: .72 }, { clipPath: arch, opacity: 0 }], { duration: 1400, fill: 'forwards' });
    await folding.finished.catch(() => {});
    if (!closing()) focusTop();
    end();
    folding.cancel();
  }
}

if (overlay) {
  window._intro = { play, HOURS, WEATHERS: Object.keys(WEATHERS) };
  if (button) {
    button.hidden = false;
    button.addEventListener('click', () => { if (!playing) play(); });
  }
  // The script beside #introOverlay has already put up the sky for a new visitor.
  if (overlay.classList.contains('waiting')) {
    if (comfortable()) import('./intro-3d.js').catch(() => {});      // Load it while the page does.
    const start = () => {
      // The sky gives up after four seconds, see Css/style.css. Then the visitor is already reading.
      if (!document.querySelector('#amr-chat[open]') && getComputedStyle(overlay).visibility !== 'hidden') return play({ hour: overlay.dataset.hour, first: true, began: +overlay.dataset.since });
      overlay.className = '';
      dispatchEvent(new CustomEvent('amr:intro', { detail: { playing: false } }));
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
  }
}
