// Amr's career as a flight of steps, with a paper cut-out of him walking up it. Loaded by career-path.js.
//
// The objects on each step stand for the entries in the timeline below it, and the
// captions in _index.html name them. Change the two together.
import {
  AmbientLight, BoxGeometry, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group,
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, SRGBColorSpace, Scene, ShadowMaterial, Shape, SphereGeometry,
  TextureLoader, TorusGeometry, Vector3, WebGLRenderer,
} from './vendor/three-0.188.0/three.min.js';
import { drawn, roundedBox, studio } from './studio-3d.js';

const COUNT = 5, PITCH = 184, WIDE = 142, DEEP = 118, LOW = 46, RISE = 25;
const LANE = 32, REST = 46; // He walks in front of the objects and stops at the right of each step, so he hides none of them.
const TALL = 90, GROW = 620, STAGGER = 170;

const THEMES = {
  light: { steps: ['#bddacf', '#86bcae', '#4d9a8b', '#1c786c', '#0a5a53'], ink: ['#0f3d42', '#0f3d42', '#fffaf0', '#fffaf0', '#fffaf0'],
           top: '#fdf8ec', gold: '#e0ac45', deep: '#12464e', sand: '#e9d3a2', paper: '#fffaf0', note: '#d9693f',
           shadow: '#17383e', ground: .2, key: 2.5, fill: .8, env: .6, exposure: 1.02 },
  dark:  { steps: ['#a9cbc1', '#78b0a4', '#4b9a8c', '#2c8577', '#197065'], ink: ['#0f3d42', '#0f3d42', '#fffaf0', '#fffaf0', '#fffaf0'],
           top: '#efe8d6', gold: '#e2b550', deep: '#1c5a63', sand: '#dcc48f', paper: '#f7f0e2', note: '#e07b52',
           shadow: '#000a0d', ground: .5, key: 2.1, fill: .45, env: .48, exposure: .98 },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = t => t * t * (3 - 2 * t);
const settle = t => { const s = t - 1; return 1 + 2.2 * s * s * s + 1.2 * s * s; }; // Overshoots slightly, then rests.
const heightOf = i => LOW + RISE * i;

// The ground under him: flat on a step, two treads in between.
function ground(x) {
  const u = clamp(x / PITCH, 0, COUNT - 1), i = Math.min(COUNT - 2, Math.floor(u));
  const within = (u - i) * PITCH, edge = WIDE / 2, gap = PITCH - WIDE;
  let level = 0;
  for (const at of [edge, edge + gap / 2, edge + gap]) level += smooth(clamp((within - at + 7) / 14, 0, 1)) / 3;
  return heightOf(i) + RISE * level;
}

// Frames from the character sheet, each with a cream edge like a cut-out from a comic.
const FRAMES = { stand: 0, walk: 4, stride: 5, wave: 3, read: 15 };
const names = Object.keys(FRAMES);
function cutouts(sheet) {
  const w = 192, h = 256, k = sheet.naturalWidth / 4 / w;
  const cell = (c, name, x) => c.drawImage(sheet, FRAMES[name] % 4 * w * k, Math.floor(FRAMES[name] / 4) * h * k, w * k, h * k, x + 5, 5, w - 10, h - 10);
  const strip = tinted => drawn(w * names.length, h, c => {
    names.forEach((name, i) => {
      for (let a = 0; a < 16; a++) {
        c.save();
        c.translate(Math.cos(a * Math.PI / 8) * 4, Math.sin(a * Math.PI / 8) * 4);
        cell(c, name, i * w);
        c.restore();
      }
    });
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w * names.length, h);
    c.globalCompositeOperation = 'source-over';
    if (!tinted) names.forEach((name, i) => cell(c, name, i * w));
  });
  return [strip(false), strip(true)].map(t => { t.repeat.set(1 / names.length, 1); return t; });
}

export async function createPath(canvas, { theme = 'light' } = {}) {
  const load = new TextureLoader();
  const image = src => load.loadAsync(src).then(t => { t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; });
  const sheet = new Image();
  sheet.src = '/Assets/amr/amr-character.webp';
  const [first, second] = await Promise.all([
    image('/Assets/books/bilingual-front-small.webp'), image('/Assets/books/human-ai-front-small.webp'), sheet.decode(),
  ]);

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const environment = scene.environment = studio(renderer);
  const camera = new PerspectiveCamera(15, 1, 100, 9000);
  const ambient = new AmbientLight('#fff8ea'), key = new DirectionalLight('#fff3dc');
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 1024);
  key.shadow.radius = 4; key.shadow.bias = -.0005; key.shadow.normalBias = .8;
  const floor = new Mesh(new PlaneGeometry(4000, 1600), new ShadowMaterial());
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(ambient, key, key.target, floor);

  // One material for each colour, shared by everything that uses it.
  const satin = (roughness, clearcoat = .3) => new MeshPhysicalMaterial({ roughness, clearcoat, clearcoatRoughness: .4 });
  const paint = { top: satin(.6, .1), gold: new MeshStandardMaterial({ metalness: .55, roughness: .34 }), deep: satin(.4), sand: satin(.6, .1),
                  paper: satin(.8, 0), note: satin(.6, .1), green: satin(.4) };
  const steps = THEMES.light.steps.map(() => satin(.5, .25));
  const labels = [];

  const mesh = (geometry, material, x = 0, y = 0, z = 0) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
  const box = (w, h, d, material, x, y, z) => mesh(new BoxGeometry(w, h, d), material, x, y + h / 2, z);
  const rod = (r, h, material, x, y, z, r2 = r) => mesh(new CylinderGeometry(r2, r, h, 28), material, x, y + h / 2, z);
  const slab = (w, d, r, h, material, y = 0) => {
    const m = mesh(new ExtrudeGeometry(roundedBox(w - 2, d - 2, r), { depth: h - 2, bevelSize: 1, bevelThickness: 1, bevelSegments: 3, curveSegments: 10 }), material, 0, y + 1, 0);
    m.rotation.x = -Math.PI / 2;
    return m;
  };
  const cut = (shape, depth, material, bevel = 1) => mesh(new ExtrudeGeometry(shape, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 18 }), material);
  const put = (object, x, z, turn = 0, y = 0) => { object.position.set(x, y, z); object.rotation.y = turn; return object; };
  const group = (...parts) => { const g = new Group(); g.add(...parts); return g; };

  function shield() {
    const outline = s => {
      const o = new Shape();
      o.moveTo(0, 29 * s); o.bezierCurveTo(8 * s, 24 * s, 15 * s, 22 * s, 22 * s, 22 * s);
      o.bezierCurveTo(23 * s, 0, 18 * s, -18 * s, 0, -29 * s);
      o.bezierCurveTo(-18 * s, -18 * s, -23 * s, 0, -22 * s, 22 * s);
      o.bezierCurveTo(-15 * s, 22 * s, -8 * s, 24 * s, 0, 29 * s);
      return o;
    };
    const rim = cut(outline(1), 4, paint.gold), face = cut(outline(.84), 5, paint.deep);
    face.position.z = 1.6;
    const lock = new Shape();
    lock.moveTo(-3.2, 2); lock.lineTo(-5, -10); lock.lineTo(5, -10); lock.lineTo(3.2, 2);
    lock.absarc(0, 6, 5.6, -.9, Math.PI + .9, false);
    const hole = cut(lock, 1.6, paint.gold, .4);
    hole.position.z = 7;
    const all = group(rim, face, hole);
    all.position.y = 33; all.rotation.x = -.1;
    return group(all, box(26, 4, 16, paint.deep, 0, 0, 1));
  }

  function bank() {
    const roof = new Shape();
    roof.moveTo(-31, 0); roof.lineTo(31, 0); roof.lineTo(0, 15); roof.closePath();
    const gable = cut(roof, 28, paint.sand, .8);
    gable.position.set(0, 46, -14);
    const g = group(box(62, 4, 38, paint.sand, 0, 0, 0), box(56, 3, 33, paint.sand, 0, 4, 0), box(58, 5, 31, paint.sand, 0, 40, 0), box(42, 33, 18, paint.deep, 0, 7, -5), gable);
    for (const x of [-22, -7.4, 7.4, 22]) g.add(rod(3.6, 33, paint.paper, x, 7, 11, 3));
    g.add(mesh(new CylinderGeometry(4.2, 4.2, 1.6, 24).rotateX(Math.PI / 2), paint.gold, 0, 52, 15.6));
    return g;
  }

  function coins() {
    const stacks = [[-17, 4, 4], [6, -8, 8], [21, 9, 12]], tall = 3.6;
    const pile = new InstancedMesh(new CylinderGeometry(10.5, 10.5, tall - .5, 36), paint.gold, 24), at = new Matrix4();
    let n = 0;
    for (const [x, z, high] of stacks) for (let i = 0; i < high; i++) pile.setMatrixAt(n++, at.makeTranslation(x + Math.sin(i * 7 + x) * .8, i * tall + tall / 2, z + Math.cos(i * 5) * .8));
    pile.castShadow = pile.receiveShadow = true;
    return pile;
  }

  const picture = (w, h, draw) => new MeshStandardMaterial({ roughness: .7, map: drawn(w * 6, h * 6, c => { c.scale(6, 6); draw(c); }) });
  function certificate() {
    const page = picture(50, 38, c => {
      c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 50, 38);
      c.strokeStyle = '#0b746655'; c.lineWidth = .5; c.strokeRect(2.5, 2.5, 45, 33);
      c.fillStyle = '#0f3d42'; c.textAlign = 'center';
      c.font = '600 13px "Source Serif 4", Georgia, serif'; c.fillText('PMP', 25, 17);
      c.fillStyle = '#a9b9b4';
      for (const [y, l] of [[21, 30], [24.5, 24]]) c.fillRect(25 - l / 2, y, l, 1.1);
      c.fillStyle = '#d6a43c'; c.beginPath(); c.arc(25, 31, 3.3, 0, 7); c.fill();
    });
    const frame = group(box(58, 46, 4, paint.gold, 0, 0, 0), mesh(new PlaneGeometry(50, 38), page, 0, 23, 2.3));
    frame.rotation.x = -.16;
    return group(frame, box(22, 3, 20, paint.deep, 0, 0, -8));
  }

  function cap() {
    const g = group(box(46, 9, 34, paint.green, 0, 0, 0), box(42, 7.4, 31, paint.paper, 1.4, .8, 0), box(42, 8, 31, paint.deep, -1, 9, 1), rod(14, 12, paint.deep, 0, 17, 0, 15));
    const board = box(43, 2.2, 43, paint.deep, 0, 29, 0);
    board.rotation.y = .62;
    const cord = box(23, .9, 1.1, paint.gold, 11, 31.2, 6);
    cord.rotation.y = -.5;
    g.add(board, cord, rod(1.8, 1.6, paint.gold, 0, 31.2, 0), rod(.6, 12, paint.gold, 21, 20, 11.6), rod(1.9, 7, paint.gold, 21, 14, 11.6, 1));
    return g;
  }

  function bars() {
    const g = group(box(62, 3, 24, paint.paper, 0, 0, 0));
    [14, 25, 21, 40].forEach((h, i) => g.add(box(10.5, h, 13, i === 3 ? paint.gold : paint.green, -21 + i * 14, 3, 0)));
    return g;
  }

  function board() {
    const back = picture(66, 44, c => {
      c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 66, 44);
      c.fillStyle = '#0b7466';
      for (const x of [3, 24.5, 46]) c.fillRect(x, 3.5, 12, 2);
      c.fillStyle = '#d8e2dc';
      for (const x of [21.6, 43.4]) c.fillRect(x, 3, .7, 38);
    });
    const g = group(box(70, 48, 3, paint.deep, 0, 16, 0), mesh(new PlaneGeometry(66, 44), back, 0, 40, 1.8));
    const notes = [[-25, 50, paint.gold], [-25, 37.5, paint.green], [-25, 25, paint.note], [-2, 50, paint.green], [-2, 37.5, paint.gold], [20, 50, paint.green]];
    for (const [x, y, material] of notes) { const n = mesh(new BoxGeometry(12, 9.6, .8), material, x + 1.5, y - 1, 2.6); n.rotation.z = Math.sin(x * 3 + y) * .06; g.add(n); }
    for (const x of [-28, 28]) { const leg = box(3, 66, 3, paint.gold, x, 0, -3.5); g.add(leg, box(4, 2.6, 20, paint.deep, x, 0, -2)); }
    return g;
  }

  function microphone(high) {
    const g = group(rod(11, 3, paint.deep, 0, 0, 0, 10), rod(1.3, high, paint.gold, 0, 3, 0));
    const head = group(rod(3.4, 17, paint.deep, 0, -15, 0, 5), mesh(new TorusGeometry(5.7, 1.2, 10, 28).rotateX(Math.PI / 2), paint.gold, 0, 3, 0), mesh(new SphereGeometry(7.2, 28, 20), paint.sand, 0, 8, 0));
    head.position.set(0, high + 6, 2); head.rotation.x = .5;
    g.add(head);
    return g;
  }

  function book(cover, ratio) {
    const h = 66, w = h * ratio, t = 8;
    const g = group(mesh(new BoxGeometry(w - 1.4, h - 2.4, t - 1.8), paint.paper, .6, h / 2, 0), box(1.4, h, t, paint.deep, -w / 2, 0, 0), box(w, h, .9, paint.deep, 0, 0, -t / 2));
    const front = box(w, h, .9, paint.deep, 0, 0, t / 2);
    g.add(front, mesh(new PlaneGeometry(w, h), new MeshStandardMaterial({ map: cover, roughness: .6 }), 0, h / 2, t / 2 + .6));
    return g;
  }

  const shape = map => map.image.width / map.image.height;
  const objects = [
    () => [put(bank(), 6, -30, -.1), put(shield(), -46, 0, .2)],
    () => [put(certificate(), -34, -32, .16), put(coins(), 2, 4)],
    () => [put(bars(), 14, -36, -.1), put(cap(), -38, -2, .2)],
    () => [put(board(), -8, -34, .06), put(microphone(50), -56, 10)],
    () => [put(book(first, shape(first)), -42, -26, .24), put(book(second, shape(second)), 14, -34, -.1), put(microphone(26), -16, 22)],
  ];

  const stairs = objects.map((make, i) => {
    const high = heightOf(i), g = new Group();
    g.position.x = i * PITCH;
    const label = new Mesh(new PlaneGeometry(112, 28), new MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false }));
    label.position.set(0, high - 27, DEEP / 2 + .4);
    labels.push(label);
    const things = group(...make());
    things.position.y = high;
    g.add(slab(WIDE, DEEP, 9, high - 8, steps[i]), slab(WIDE + 2, DEEP + 2, 10, 3, paint.gold, high - 8.6), slab(WIDE + 4, DEEP + 4, 11, 6.4, paint.top, high - 6.4), label, things);
    if (i < COUNT - 1) {
      const gap = PITCH - WIDE;
      for (const n of [0, 1]) {
        const top = high + RISE * (n + 1) / 3, tread = slab(gap / 2 - 3, 58, 4, top - 5, steps[i]), cover = slab(gap / 2 - 1.6, 60, 4.6, 5, paint.top, top - 5);
        for (const part of [tread, cover]) { part.position.x = WIDE / 2 + gap * (n + .5) / 2 + (n ? .4 : 1.6); part.position.z = LANE; g.add(part); }
      }
    }
    scene.add(g);
    return { group: g, things };
  });

  const length = PITCH * (COUNT - 1) + WIDE + 26;
  const base = group(slab(length, DEEP + 26, 14, 9, paint.deep, -11), slab(length + 2, DEEP + 28, 15, 2.6, paint.gold, -2.6));
  base.position.x = PITCH * (COUNT - 1) / 2;
  floor.position.y = -11;
  scene.add(base);

  // Him: a printed front, a few plain layers behind for the thickness of the card, and a round foot.
  const [print, plain] = cutouts(sheet);
  const walker = new Group(), card = new Group();
  const figure = new PlaneGeometry(TALL * .75, TALL);
  const front = new Mesh(figure, new MeshStandardMaterial({ map: print, alphaTest: .5, alphaToCoverage: true, roughness: .8, side: 2 }));
  front.position.z = 2.6;
  const layers = new InstancedMesh(figure, new MeshStandardMaterial({ map: plain, alphaTest: .5, alphaToCoverage: true, roughness: .8, side: 2 }), 7), at = new Matrix4();
  for (let i = 0; i < 7; i++) layers.setMatrixAt(i, at.makeTranslation(0, 0, i * .4));
  front.castShadow = layers.castShadow = layers.receiveShadow = true;
  card.add(front, layers);
  card.position.y = TALL / 2 + .6;
  walker.add(card, rod(15, 2.6, paint.green, 0, 0, 1));
  walker.position.z = LANE;
  scene.add(walker);

  const state = { x: 0, y: 0 };
  let selected = 0, from = 0, spot = 0, setOff = 0, time = 0, rising = 0, aspect = 2.6, near = false, last = 0;
  let look = null;

  function pose(name, flip = false) {
    for (const map of [print, plain]) {
      map.repeat.x = (flip ? -1 : 1) / names.length;
      map.offset.x = (names.indexOf(name) + (flip ? 1 : 0)) / names.length;
    }
  }

  const target = () => selected * PITCH + REST;

  // Raises the steps one by one and sends him from the first to the last.
  function enter(now, animate) {
    rising = animate ? now : now - 1e6;
    spot = from = 0;
    walker.visible = false;
    go(COUNT - 1, now + (animate ? STAGGER * 2 + 250 : 0), animate);
  }
  function go(index, now, animate) {
    selected = clamp(index, 0, COUNT - 1);
    from = spot;
    const far = Math.abs(target() - from) / PITCH;
    setOff = now;
    time = animate ? 420 * far + 380 * Math.sqrt(far) : 0;
    if (!animate) spot = target();
  }

  function setTheme(name) {
    const t = THEMES[name] || THEMES.light;
    for (const k of ['top', 'gold', 'deep', 'sand', 'paper', 'note']) paint[k].color.set(t[k]);
    paint.green.color.set(t.steps[3]);
    steps.forEach((material, i) => material.color.set(t.steps[i]));
    labels.forEach((label, i) => {
      label.material.map?.dispose();
      label.material.map = drawn(448, 112, (c, w, h) => {
        c.fillStyle = t.ink[i]; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '600 84px "Source Serif 4", Georgia, serif';
        c.fillText(label.userData.text || '', w / 2, h / 2 + 4);
      });
      label.material.needsUpdate = true;
    });
    floor.material.color.set(t.shadow); floor.material.opacity = t.ground;
    key.intensity = t.key; ambient.intensity = t.fill;
    scene.environmentIntensity = t.env; renderer.toneMappingExposure = t.exposure;
  }
  function setLabels(texts, name) {
    labels.forEach((label, i) => { label.userData.text = texts[i]; });
    setTheme(name);
  }

  function resize(width, height, ratio) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    aspect = width / height;
    near = aspect < 1.8; // Phones have no room for all five steps, so follow him.
    look = null;
  }

  // Which step is under a point, given as fractions of the view from its top left.
  const corner = new Vector3();
  function stepAt(px, py) {
    for (let i = 0; i < COUNT; i++) {
      let l = 1, r = 0, t = 1, b = 0;
      for (const x of [-WIDE / 2, WIDE / 2]) for (const y of [0, heightOf(i) + 62]) {
        corner.set(i * PITCH + x, y, DEEP / 2 * (y ? -.3 : 1)).project(camera);
        const u = corner.x / 2 + .5, v = .5 - corner.y / 2;
        l = Math.min(l, u); r = Math.max(r, u); t = Math.min(t, v); b = Math.max(b, v);
      }
      if (px >= l && px <= r && py >= t && py <= b) return i;
    }
    return -1;
  }

  // Draws one frame and says whether anything is still moving.
  function render(now, animate = true) {
    const dt = animate ? clamp(now - last, 0, 250) / 1000 : 10;
    last = now;
    let busy = false;
    stairs.forEach((stair, i) => {
      const t = animate ? clamp((now - rising - i * STAGGER) / GROW, 0, 1) : 1, u = animate ? clamp((now - rising - i * STAGGER - GROW * .55) / GROW, 0, 1) : 1;
      if (u < 1) busy = true;
      stair.group.visible = t > 0;
      stair.group.scale.y = Math.max(.001, smooth(t));
      stair.things.scale.setScalar(Math.max(.001, settle(u)));
    });
    const goal = target(), t = time && animate ? clamp((now - setOff) / time, 0, 1) : 1;
    spot = from + (goal - from) * smooth(t);
    const walking = t > 0 && t < 1;
    if (t < 1) busy = true;
    const stride = Math.abs(spot - from) / 21;
    pose(walking ? (Math.floor(stride) % 2 ? 'walk' : 'stride') : t < 1 ? 'stand' : selected === COUNT - 1 ? 'read' : selected ? 'stand' : 'wave', walking && goal < from);
    const grown = clamp((now - rising) / GROW, 0, 1);
    walker.visible = !animate || grown > .5;
    walker.position.set(spot, ground(spot) * (animate ? smooth(grown) : 1) + (walking ? Math.abs(Math.sin(stride * Math.PI)) * 3.4 : 0), LANE);
    card.rotation.z = walking ? Math.sin(stride * Math.PI) * .035 : 0;

    const middle = (COUNT - 1) / 2 * PITCH;
    const aim = near ? { x: spot - REST + 6, y: ground(spot) + 14, w: 258 } : { x: middle - 26 + (spot - middle) * .03, y: 92, w: Math.max(PITCH * COUNT + 84, 330 * aspect) };
    look ||= aim;
    const ease = 1 - Math.exp(-dt * 6);
    for (const k in look) { look[k] += (aim[k] - look[k]) * ease; if (Math.abs(aim[k] - look[k]) > .1) busy = true; }
    const half = Math.tan(camera.fov * Math.PI / 360);
    const far = look.w / 2 / (half * aspect), yaw = -.3 + state.x * .14, pitch = .3 + state.y * .06;
    camera.aspect = aspect;
    camera.position.set(look.x + Math.sin(yaw) * Math.cos(pitch) * far, look.y + Math.sin(pitch) * far, Math.cos(yaw) * Math.cos(pitch) * far);
    camera.lookAt(look.x, look.y, 0);
    camera.updateProjectionMatrix();
    walker.rotation.y = yaw * .8;
    const reach = look.w / 2 + 110;
    key.target.position.set(look.x, 60, 0);
    key.position.set(look.x - 230 + state.x * 50, 520, 400);
    Object.assign(key.shadow.camera, { left: -reach, right: reach, top: 280, bottom: -260, near: 60, far: 1300 });
    key.shadow.camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return busy;
  }

  function dispose() {
    scene.traverse(o => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose(); }
      if (o.isInstancedMesh) o.dispose();
    });
    environment.dispose();
    key.shadow.map?.dispose();
    renderer.dispose();
  }

  setTheme(theme);
  return { state, enter, go, setLabels, setTheme, resize, render, stepAt, dispose };
}
