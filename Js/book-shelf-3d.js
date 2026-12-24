// Draws every book on the page with one WebGL context, copied into a small 2D
// canvas per card. A card is only redrawn while its book is moving.
import {
  AmbientLight, DirectionalLight, Group, Mesh, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry,
  Scene, ShadowMaterial, WebGLRenderer,
} from './vendor/three-0.188.0/three.min.js';
import { makeBook } from './book-3d.js';
import { BOOKS, paintPage } from './book-pages.js';
import { drawn, studio } from './studio-3d.js';

const FOV = 24, HALF = Math.tan(FOV * Math.PI / 360);
const REST = { yaw: .46, tilt: .05, roll: .07, open: 0, lift: 0 };

export async function createShelf(hosts) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const environment = scene.environment = studio(renderer);
  scene.environmentIntensity = .6;
  const camera = new PerspectiveCamera(FOV, 1, 10, 900);
  const key = new DirectionalLight('#fff3df', 2.2);
  key.position.set(-110, 170, 240);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(512);
  Object.assign(key.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 40, far: 620 });
  key.shadow.radius = 4; key.shadow.bias = -.001; key.shadow.normalBias = .6;
  const wall = new Mesh(new PlaneGeometry(900, 900), new ShadowMaterial({ color: '#0d2b2c', opacity: .22 }));
  wall.position.z = -46;
  wall.receiveShadow = true;
  scene.add(new AmbientLight('#fff8ec', .8), key, wall);

  const cards = await Promise.all(hosts.map(async host => {
    const id = host.dataset.bookArt, book = BOOKS[id], h = 420;
    // The page that shows when the cover lifts.
    const peek = book.peek && Object.assign(new Image(), { src: '/Assets/' + book.peek });
    await peek?.decode().catch(() => {});
    const title = drawn(Math.round(h * book.ratio), h, (c, a, b) => paintPage(c, a, b, book, book.pages[0], 1, peek?.naturalWidth && peek));
    const model = await makeBook(id, { small: true, pages: [title] });
    const holder = new Group();
    holder.add(model.group);
    holder.visible = false;
    scene.add(holder);
    const canvas = document.createElement('canvas');
    canvas.className = 'book-live';
    canvas.setAttribute('aria-hidden', 'true');
    return { host, model, holder, canvas, pen: canvas.getContext('2d'), zone: host.closest('article') || host,
      // Books swing in from their spines the first time they are seen.
      now: { ...REST, yaw: 1.35 }, goal: { ...REST }, seen: false, over: false, dirty: true };
  }));

  const off = new AbortController();
  const on = (target, type, fn) => target.addEventListener(type, fn, { signal: off.signal, passive: true });
  let frame = 0, last = 0, slow = 0, counted = 0, ratio = Math.min(devicePixelRatio || 1, 2);

  function wake() { if (!frame && !document.hidden) { last = 0; frame = requestAnimationFrame(tick); } }

  function paint(card) {
    const { canvas, host, model, holder, now } = card;
    const w = Math.round(host.clientWidth * ratio), h = Math.round(host.clientHeight * ratio);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const size = renderer.domElement;
    if (size.width !== w || size.height !== h) renderer.setSize(w, h, false);
    for (const c of cards) c.holder.visible = c === card;
    model.open(now.open);
    holder.rotation.set(now.tilt, now.yaw, now.roll);
    holder.position.set(now.open * model.width * .3, now.lift * 1.5, now.lift * 4);
    // The book fills about three quarters of the card, whichever way is tighter.
    const aspect = w / h, tall = model.height * (1.25 + now.open * .9), wide = model.width * 1.42;
    camera.aspect = aspect;
    camera.position.z = Math.max(tall / 2 / HALF, wide / 2 / HALF / aspect);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    card.pen.clearRect(0, 0, w, h);
    card.pen.drawImage(renderer.domElement, 0, 0);
    if (!canvas.isConnected) { host.append(canvas); host.classList.add('live'); }
  }

  function tick(time) {
    frame = 0;
    const gap = last ? time - last : 16;
    last = time;
    const ease = 1 - Math.exp(-Math.min(gap, 50) / 1000 * 5.5);
    let moving = false;
    for (const card of cards) {
      if (!card.seen) continue;
      let changed = card.dirty;
      for (const k in card.goal) {
        const d = card.goal[k] - card.now[k];
        if (Math.abs(d) > .0015) { card.now[k] += d * ease; changed = moving = true; }
      }
      card.dirty = false;
      if (changed) paint(card);
    }
    counted++;
    if (gap > 45) slow++;
    if (counted === 40) { if (slow > 20) ratio = Math.max(1, ratio / 2); counted = slow = 0; }
    if (moving && !document.hidden) frame = requestAnimationFrame(tick);
  }

  // Without a pointer over it, a book turns a little as the page scrolls past.
  function settle(card) {
    if (card.over) return;
    const box = card.host.getBoundingClientRect();
    const place = Math.max(-1, Math.min(1, (box.top + box.height / 2) / innerHeight * 2 - 1));
    Object.assign(card.goal, REST, { yaw: REST.yaw + place * .16, tilt: REST.tilt + place * .07 });
  }
  function scroll() {
    let any = false;
    for (const card of cards) if (card.near) { settle(card); any = true; }
    if (any) wake();
  }

  const sight = new IntersectionObserver(entries => {
    for (const e of entries) {
      const card = cards.find(c => c.host === e.target);
      card.near = e.isIntersecting;
      if (e.isIntersecting && !card.seen) { card.seen = true; settle(card); }
    }
    wake();
  }, { threshold: .15 });
  const layout = new ResizeObserver(() => { for (const c of cards) c.dirty = true; wake(); });

  for (const card of cards) {
    sight.observe(card.host);
    layout.observe(card.host);
    on(card.zone, 'pointermove', e => {
      if (e.pointerType === 'touch') return;
      card.over = true;
      const box = card.zone.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width * 2 - 1, y = (e.clientY - box.top) / box.height * 2 - 1;
      // Facing the reader, with the cover lifted enough to see the title page.
      Object.assign(card.goal, { yaw: -.3 + x * .22, tilt: .06 + y * .12, roll: 0, open: .23, lift: 1 });
      wake();
    });
    on(card.zone, 'pointerleave', () => { card.over = false; settle(card); wake(); });
  }
  on(window, 'scroll', scroll);
  on(document, 'visibilitychange', wake);

  function dispose() {
    off.abort();
    cancelAnimationFrame(frame);
    sight.disconnect(); layout.disconnect();
    for (const c of cards) { c.canvas.remove(); c.host.classList.remove('live'); c.model.dispose(); }
    environment.dispose(); key.shadow.map?.dispose();
    renderer.dispose(); renderer.forceContextLoss();
  }
  return { dispose };
}
