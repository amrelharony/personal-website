// The dialog where a visitor turns a book around, opens it and turns its pages.
import {
  AmbientLight, DirectionalLight, Group, Mesh, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry,
  Scene, ShadowMaterial, WebGLRenderer,
} from './vendor/three-0.188.0/three.min.js';
import { makeBook } from './book-3d.js';
import { BOOKS, pageText, paintPage } from './book-pages.js';
import { drawn, studio } from './studio-3d.js';
import { calm } from './webgl-ready.js';

const RAD = Math.PI / 180, FOV = 26;
const touch = matchMedia('(hover: none) and (pointer: coarse)');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;

const STYLE = `
  :host { all: initial }
  * { box-sizing: border-box }
  dialog {
    --ink:#102f35; --muted:#4c6566; --paper:#faf9f5; --line:#cfdbd7; --wash:#e6eeea; --light:#fffdf6; --deep:#d3e2dd; --accent:#006b61;
    color-scheme: light; color:var(--ink); background:var(--paper); padding:0; border:0; border-radius:24px; overflow:hidden; margin:auto;
    font: 500 15px/1.4 Inter, system-ui, sans-serif; text-align:start;
    width:min(94vw,1120px); height:min(92vh,860px); height:min(92dvh,860px); max-width:100vw; max-height:100dvh; box-shadow:0 24px 90px #081a2490;
  }
  dialog.dark { color-scheme: dark; --ink:#f7f4eb; --paper:#102329; --muted:#bed1ce; --line:#385258; --wash:#19353a; --light:#34565a; --deep:#152b31; --accent:#80d7c6 }
  dialog::backdrop { background:#04171bd6 }
  dialog[open] { display:grid; grid-template:auto minmax(0,1fr) auto / minmax(0,1fr) }
  header, footer, .group { display:flex; align-items:center }
  header, footer { justify-content:space-between; gap:12px; padding:14px 22px }
  header { border-bottom:1px solid var(--line) }
  header span { color:var(--accent); font-size:12px; font-weight:700; letter-spacing:.08em; text-transform:uppercase }
  h2 { margin:2px 0 0; font:normal 27px/1.1 "Source Serif 4", Georgia, serif; letter-spacing:-.03em }
  button, footer a {
    font:inherit; font-weight:600; background:none; color:inherit; border:1px solid var(--line); text-decoration:none;
    display:inline-flex; align-items:center; justify-content:center; gap:6px; flex-shrink:0;
    height:44px; min-width:44px; border-radius:10px; cursor:pointer; touch-action:manipulation;
  }
  svg { width:21px; height:21px; stroke:currentColor; fill:none; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round }
  .group { gap:6px }
  .group :is(button, a) { padding-inline:13px }
  .group .icon { padding:0; width:44px }
  #place { min-width:118px; text-align:center; font-variant-numeric:tabular-nums; font-size:14px }
  #next, #read { background:var(--accent); border-color:var(--accent); color:var(--paper) }
  button:disabled { opacity:.42; cursor:default }
  @media (hover:hover) { :is(button,a):not(:disabled):hover { filter:brightness(.94) } }
  #back[aria-pressed=true] { background:var(--wash); border-color:var(--accent) }
  :focus-visible { outline:3px solid var(--accent); outline-offset:2px }
  .stage {
    position:relative; overflow:hidden; background:radial-gradient(ellipse at 50% 40%,var(--light),var(--deep) 85%);
    touch-action:none; user-select:none; -webkit-user-select:none; cursor:grab;
  }
  .stage:focus-visible { outline-offset:-4px }
  .stage:active { cursor:grabbing }
  canvas { position:absolute; inset:0; width:100%; height:100%; display:block; opacity:0; transition:opacity .35s }
  .ready canvas { opacity:1 }
  .hint {
    position:absolute; bottom:10px; inset-inline:8px; margin:auto; width:fit-content; padding:4px 12px; border-radius:12px;
    font-size:13px; color:var(--ink); background:color-mix(in srgb,var(--paper) 84%,transparent); text-align:center; pointer-events:none; transition:opacity .3s;
  }
  .used .hint { opacity:0 }
  .notice { position:absolute; inset:0; display:grid; place-content:center; justify-items:center; gap:10px; color:var(--muted) }
  .ready .notice { display:none }
  .sr { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap }
  [hidden] { display:none !important }
  footer { border-top:1px solid var(--line) }
  @media (max-width:760px), (max-height:520px) {
    dialog { width:100vw; height:100vh; height:100dvh; border-radius:0; padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left) }
    header { padding:10px 16px }
    h2 { font-size:22px }
  }
  @media (max-width:900px) { footer { flex-wrap:wrap; justify-content:center; gap:10px 20px } }
  @media (max-width:760px) {
    footer { padding:10px 14px }
    .turns { width:100%; justify-content:space-between }
    .turns button { flex:1 1 0; min-width:0; padding-inline:6px }
    #place { min-width:88px }
    .tools { flex-wrap:wrap; justify-content:center }
    .zoom { display:none }
  }
  /* A phone on its side has no height to spare, so the buttons move beside the book. */
  @media (orientation:landscape) and (max-height:520px) {
    dialog[open] { grid-template:auto minmax(0,1fr) / minmax(0,1fr) 236px }
    .stage { grid-area:1 / 1 / 3 / 2 }
    header { align-items:start; border:0; padding:12px 14px 6px }
    header span { font-size:11px; letter-spacing:.04em }
    h2 { font-size:19px }
    footer { flex-flow:column; justify-content:end; align-items:stretch; border:0; padding:6px 14px 12px; gap:8px; overflow-y:auto }
    .turns { flex-wrap:wrap; justify-content:space-between }
    .turns button { flex:1 1 0; min-width:0; padding-inline:4px }
    #place { order:-1; flex:1 0 100% }
    .tools { flex-wrap:wrap }
    .tools :is(button, a) { flex:1 1 auto }
    .zoom { display:none }
  }
`;

function arLink(book) {
  if (!book.ar) return '';
  const label = 'See it in your room';
  if (document.createElement('a').relList.supports?.('ar')) {
    return `<a rel="ar" href="${book.ar.ios}"><img src="/Assets/${book.small}" width="16" height="23" alt=""> ${label}</a>`;
  }
  if (!/Android/i.test(navigator.userAgent)) return '';
  const file = encodeURIComponent(location.origin + book.ar.android), back = encodeURIComponent(location.href);
  return `<a href="intent://arvr.google.com/scene-viewer/1.0?file=${file}&mode=ar_preferred#Intent;scheme=https;package=com.google.ar.core;action=android.intent.action.VIEW;S.browser_fallback_url=${back};end;">${label}</a>`;
}

export function openBook(id, opener) {
  const book = BOOKS[id];
  const shell = document.createElement('div');
  const root = shell.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${STYLE}</style>
    <dialog aria-labelledby="name">
      <header>
        <div><span>${book.label}${book.total ? ' · Sample pages' : ''}</span><h2 id="name">${book.title}</h2></div>
        <button type="button" id="close" class="icon" aria-label="Close" autofocus>${icon('M6 6l12 12M6 18L18 6')}</button>
      </header>
      <div class="stage" tabindex="0" role="group" aria-label="3D book. Left and right arrows turn pages. Hold Shift with an arrow to rotate. Plus and minus zoom, 0 resets.">
        <canvas aria-hidden="true"></canvas>
        <div class="notice"><span role="status">Loading the book…</span><button type="button" id="retry" hidden>Try again</button></div>
        <div class="hint">${touch.matches ? 'Tap to open · Swipe to turn pages · Pinch to zoom' : 'Click the book to open it · Drag to turn it around'}</div>
        <div class="sr" id="reading" aria-live="polite"></div>
      </div>
      <footer>
        <div class="group turns" role="group" aria-label="Pages">
          <button type="button" id="previous">${icon('M15 5l-7 7 7 7')} Previous</button>
          <span id="place"></span>
          <button type="button" id="next"><span></span> ${icon('M9 5l7 7-7 7')}</button>
        </div>
        <div class="group tools">
          <button type="button" id="back" aria-pressed="false" ${book.back ? '' : 'hidden'}>Back cover</button>
          <span class="group zoom">
            <button type="button" id="minus" class="icon" aria-label="Zoom out">${icon('M5 12h14')}</button>
            <button type="button" id="plus" class="icon" aria-label="Zoom in">${icon('M5 12h14M12 5v14')}</button>
          </span>
          ${arLink(book)}
          <a id="read" href="${book.link.href}" ${book.link.href.startsWith('http') ? 'target="_blank" rel="noopener"' : ''}>${book.link.text}</a>
        </div>
      </footer>
    </dialog>`;
  const find = s => root.querySelector(s);
  const dialog = find('dialog'), stage = find('.stage'), canvas = find('canvas');
  const html = document.documentElement;

  let model = null, renderer = null, scene, camera, pivot, key, environment, closed = false;
  let frame = 0, last = 0, stop = 0, turned = 0, narrow = false, showBack = false;
  // now eases towards goal. yaw and tilt are in degrees, shift moves the book so the open pages stay centred.
  const now = { turned: 0, yaw: 62, tilt: 10, shift: 0, wide: 1, zoom: 1, x: 0, y: 0 };
  const goal = { ...now, yaw: 28, tilt: 7 };

  function stops() {
    const list = [{ turned: 0, name: 'Cover', read: [] }];
    const n = book.pages.length, no = i => book.pages[i - 1].number || i, of = ` of ${book.total || n}`;
    for (let t = 1; t <= (n + 1) / 2; t++) {
      const left = t > 1 ? 2 * t - 2 : 0, right = 2 * t - 1;
      if (narrow) {
        if (left) list.push({ turned: t, side: -1, name: `Page ${no(left)}${of}`, read: [left] });
        list.push({ turned: t, side: 1, name: `Page ${no(right)}${of}`, read: [right] });
      } else list.push({ turned: t, side: 0, name: left ? `Pages ${no(left)}–${no(right)}` : `Page ${no(right)}`, read: left ? [left, right] : [right] });
    }
    return list;
  }

  function show(index, announce = true) {
    const list = stops();
    stop = clamp(index, 0, list.length - 1);
    const s = list[stop];
    goal.turned = s.turned;
    goal.zoom = 1; goal.x = goal.y = 0;
    if (s.turned) {
      showBack = false;
      goal.yaw = 0; goal.tilt = narrow ? 3 : 9;
      if (Math.abs(now.yaw) > 180) now.yaw %= 360;
    } else {
      goal.yaw = showBack ? 180 : 28; goal.tilt = showBack ? 3 : 7;
    }
    const w = model ? model.width : 100 * book.ratio;
    goal.shift = !s.turned ? 0 : s.side === 0 ? w / 2 : s.side < 0 ? w : 0;
    goal.wide = s.turned && s.side === 0 ? 2 : 1;
    find('#place').textContent = showBack ? 'Back cover' : s.name;
    find('#previous').disabled = stop === 0;
    find('#next').disabled = stop === list.length - 1;
    find('#next span').textContent = stop ? 'Next' : 'Open';
    find('#back').setAttribute('aria-pressed', String(showBack));
    if (announce) {
      stage.classList.add('used');
      find('#reading').textContent = s.read.map(n => pageText(book.pages[n - 1])).join(' ') || (showBack ? 'Back cover' : 'Closed book');
    }
    fetchPages(s.turned);
    wake();
  }
  const turn = by => { showBack = false; if (by) turned++; show(stop + by); };

  // Sample pages load as the reader gets near them: the open pages first, then the next two turns, then one back.
  const fetched = new Set();
  function fetchPages(turned) {
    if (!model) return;
    for (const offset of [-3, -2, -1, 0, 1, 2, -5, -4]) {
      const i = 2 * turned + offset;
      const page = book.pages[i];
      if (!page?.image || fetched.has(i)) continue;
      fetched.add(i);
      const image = new Image();
      image.src = '/Assets/' + page.image;
      image.decode().then(() => page, () => {
        fetched.delete(i); // Turning back to the page tries again.
        return { head: `Page ${page.number}`, big: 'This page didn’t load.', text: ['Check your connection, then turn back to it.'] };
      }).then(shown => {
        if (closed) return;
        model.setPage(i, texture(shown, i, image));
        wake();
      });
    }
  }
  const size = innerWidth < 760 ? 1200 : 1600;
  function texture(page, i, image) {
    const h = !page.image ? size : image ? Math.min(size, image.naturalHeight) : 160;
    const t = drawn(Math.round(h * book.ratio), h, (c, a, b) => paintPage(c, a, b, book, page, i + 1, image));
    t.anisotropy = 8;
    return t;
  }

  function zoom(factor) {
    goal.zoom = clamp(goal.zoom * factor, 1, 3);
    if (goal.zoom === 1) goal.x = goal.y = 0;
    wake();
  }
  function rotate(dx, dy) {
    goal.yaw += dx;
    goal.tilt = clamp(goal.tilt + dy, -35, 50);
    if (goal.turned) goal.yaw = clamp(goal.yaw, -55, 55);
    wake();
  }

  function wake() {
    if (!frame && model && !closed) { last = 0; frame = requestAnimationFrame(tick); }
  }
  function tick(time) {
    frame = 0;
    const dt = last ? Math.min(.05, (time - last) / 1000) : 1 / 60;
    last = time;
    let moving = false;
    for (const k in goal) {
      const gap = goal[k] - now[k];
      if (calm.matches || Math.abs(gap) < .0008) now[k] = goal[k];
      // Pages turn at a steady pace. Everything else eases in.
      else if (k === 'turned') now[k] += Math.sign(gap) * Math.min(Math.abs(gap), dt * (1.15 + Math.max(0, Math.abs(gap) - 1)));
      else now[k] += gap * (1 - Math.exp(-dt * 6));
      if (now[k] !== goal[k]) moving = true;
    }
    draw();
    if (moving && !closed) frame = requestAnimationFrame(tick);
  }
  function draw() {
    const whole = Math.floor(now.turned), part = now.turned - whole;
    model.open(whole + part * part * (3 - 2 * part));
    model.group.position.x = now.shift;
    pivot.rotation.set(now.tilt * RAD, now.yaw * RAD, 0);
    const aspect = canvas.clientWidth / canvas.clientHeight, half = Math.tan(FOV * RAD / 2);
    // Closed books get a little more air, since they turn.
    const tall = model.height * (1.24 - .08 * Math.min(1, now.turned)), wide = model.width * now.wide * (now.wide > 1.01 ? 1.08 : narrow && now.turned > .5 ? 1.06 : 1.4);
    const far = Math.max(tall / 2 / half, wide / 2 / half / aspect) / now.zoom + model.depth / 2;
    const unit = 2 * half * far / canvas.clientHeight;
    camera.aspect = aspect;
    camera.position.set(-now.x * unit, now.y * unit - 1, far);
    camera.near = Math.max(1, far - 160); camera.far = far + 500;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  function resize() {
    if (!model || !stage.clientWidth || !stage.clientHeight) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    const was = narrow, before = stops()[stop];
    narrow = stage.clientWidth / stage.clientHeight < 1.05 * 2 * book.ratio * .75 && stage.clientWidth < 760;
    if (was !== narrow) show(Math.max(0, stops().findIndex(s => s.turned === before.turned && (!before.side || !s.side || s.side === before.side))), false);
    draw();
  }

  async function build() {
    find('#retry').hidden = true;
    find('[role=status]').textContent = 'Loading the book…';
    try {
      renderer ||= new WebGLRenderer({ canvas, alpha: true, antialias: true });
      renderer.toneMapping = NeutralToneMapping;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = PCFShadowMap;
      await Promise.race([document.fonts?.load('600 20px "Source Serif 4"'), new Promise(r => setTimeout(r, 1200))]).catch(() => {});
      const made = await makeBook(id, { pages: book.pages.map((page, i) => texture(page, i)) });
      if (closed) return made.dispose();
      model = made;
      scene = new Scene();
      scene.environment = environment = studio(renderer);
      scene.environmentIntensity = .55;
      camera = new PerspectiveCamera(FOV, 1, 1, 1000);
      key = new DirectionalLight('#fff9ef', 2.2);
      key.position.set(-90, 190, 210);
      key.castShadow = true;
      key.shadow.mapSize.setScalar(1024);
      Object.assign(key.shadow.camera, { left: -190, right: 190, top: 170, bottom: -170, near: 20, far: 620 });
      key.shadow.radius = 5; key.shadow.bias = -.0007; key.shadow.normalBias = .5;
      const floor = new Mesh(new PlaneGeometry(1200, 700), new ShadowMaterial({ color: '#06201f', opacity: .2 }));
      floor.rotation.x = -Math.PI / 2; floor.position.y = -model.height / 2 - 5;
      floor.receiveShadow = true;
      pivot = new Group();
      pivot.add(model.group);
      scene.add(new AmbientLight('#fffdf8', .85), key, floor, pivot);
      stage.classList.add('ready');
      resize();
      show(stop, false);
    } catch (error) {
      console.warn('3D book unavailable.', error);
      find('[role=status]').textContent = 'The book didn’t load.';
      find('#retry').hidden = false;
    }
  }

  // Dragging, pinching and tapping.
  const pointers = new Map();
  let travelled = 0, startX = 0, startY = 0, swiping = false;
  const spread = () => { const [a, b] = [...pointers.values()]; return Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)); };
  stage.onpointerdown = e => {
    if (e.button !== 0 || pointers.size >= 2 || e.target.closest('button')) return;
    stage.setPointerCapture(e.pointerId);
    if (!pointers.size) {
      travelled = 0;
      startX = e.clientX; startY = e.clientY;
      // On an open book a finger turns pages, a mouse tilts the book.
      swiping = e.pointerType === 'touch' && goal.turned > 0 && goal.zoom === 1;
    }
    pointers.set(e.pointerId, e);
  };
  stage.onpointermove = e => {
    const old = pointers.get(e.pointerId);
    if (!old || !model) return;
    const before = pointers.size === 2 ? spread() : 0;
    pointers.set(e.pointerId, e);
    const dx = e.clientX - old.clientX, dy = e.clientY - old.clientY;
    travelled += Math.abs(dx) + Math.abs(dy);
    if (before) { travelled = 99; swiping = false; return zoom(spread() / before); }
    if (travelled < 6) return;
    if (goal.zoom > 1) {
      const mx = stage.clientWidth * (goal.zoom - 1) / 2, my = stage.clientHeight * (goal.zoom - 1) / 2;
      goal.x = clamp(goal.x + dx, -mx, mx); goal.y = clamp(goal.y + dy, -my, my);
      wake();
    } else if (swiping) rotate(dx * .09, 0);
    else rotate(dx * .35, dy * .25);
  };
  stage.onpointerup = e => {
    if (!pointers.delete(e.pointerId) || !model) return;
    if (travelled >= 6) {
      if (!swiping) return;
      const dx = e.clientX - startX, dy = e.clientY - startY;
      return turn(Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) ? 0 : dx < 0 ? 1 : -1);
    }
    const box = stage.getBoundingClientRect();
    turn(stop && e.clientX < box.left + box.width / 2 ? -1 : 1);
  };
  stage.onpointercancel = stage.onlostpointercapture = e => pointers.delete(e.pointerId);
  stage.addEventListener('wheel', e => {
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    zoom(Math.exp(clamp(-e.deltaY * .002, -.32, .32)));
  }, { passive: false });

  find('#previous').onclick = () => turn(-1);
  find('#next').onclick = () => turn(1);
  find('#back').onclick = () => { showBack = !showBack; show(0); };
  find('#minus').onclick = () => zoom(1 / 1.5);
  find('#plus').onclick = () => zoom(1.5);
  find('#retry').onclick = build;
  dialog.onkeydown = e => {
    if (e.metaKey || e.altKey || e.ctrlKey) return;
    const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (arrow && e.shiftKey) rotate(arrow[0] * 15, arrow[1] * 10);
    else if (arrow?.[0]) turn(arrow[0]);
    else if (arrow) rotate(0, arrow[1] * 10);
    else if (e.key === '+' || e.key === '=') zoom(1.5);
    else if (e.key === '-') zoom(1 / 1.5);
    else if (e.key === '0') show(stop, false);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  const overflow = html.style.overflow;
  const close = () => dialog.close();
  const watch = new ResizeObserver(resize);
  dialog.classList.toggle('dark', html.dataset.amrTheme === 'dark');
  html.style.overflow = 'hidden';
  document.body.append(shell);
  find('#close').onclick = close;
  find('#read').addEventListener('click', () => { if (!book.link.href.startsWith('http')) close(); });
  dialog.onclick = e => {
    if (e.target !== dialog || !e.detail) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  };
  addEventListener('popstate', close);
  dialog.onclose = () => {
    closed = true;
    cancelAnimationFrame(frame);
    watch.disconnect();
    removeEventListener('popstate', close);
    html.style.overflow = overflow;
    model?.dispose(); environment?.dispose(); key?.shadow.map?.dispose();
    renderer?.dispose(); renderer?.forceContextLoss();
    shell.remove();
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    dispatchEvent(new CustomEvent('amr:book', { detail: turned }));      // Ask Amr is glad when somebody turned pages, see Js/amr-mind.js
  };
  dialog.showModal();
  narrow = stage.clientWidth < 760 && stage.clientWidth / stage.clientHeight < 1.575 * book.ratio;
  show(0, false);
  watch.observe(stage);
  build();
}
