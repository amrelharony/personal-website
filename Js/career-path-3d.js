// Amr's career as a flight of steps, with a paper cut-out of him walking up it. Loaded by career-path.js.
//
// Every entry of the career list stands on its step as an object. The camera shows the whole
// flight, or comes close to one step so a visitor can pick the objects on it.
import {
  AmbientLight, DirectionalLight, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, SRGBColorSpace, Scene, ShadowMaterial, TextureLoader,
  TorusGeometry, Vector3, WebGLRenderer,
} from './vendor/three-0.188.0/three.min.js';
import { careerObjects } from './career-objects-3d.js';
import { paperAmr } from './paper-amr-3d.js';
import { drawn, roundedBox, studio } from './studio-3d.js';

const PITCH = 268, WIDE = 222, DEEP = 172, LOW = 50, RISE = 44;
const LANE = 60, REST = 92; // He walks along the front edge and stops at the right of each step.
const TALL = 90, LIFT = 15, GROW = 620, STAGGER = 380;
// Where the objects stand on a step, by how many there are. The first is the main one.
const PLACES = {
  1: [[-20, -10]],
  2: [[-56, -6], [18, -30]],
  3: [[-64, 6], [-2, -32], [50, -10]],
  4: [[-74, 10], [-22, -48], [16, -46], [48, 8]],
  5: [[-74, 12], [-36, -52], [4, 6], [26, -52], [62, -18]],
  6: [[-74, 14], [-70, -52], [-26, -54], [-14, 14], [22, -54], [44, 6]],
  7: [[-64, 18], [-78, -50], [-32, -58], [14, -58], [66, -44], [-22, 14], [30, 12]],
};

const THEMES = {
  light: { first: '#c6e0d6', last: '#0a5a53', top: '#fdf8ec', gold: '#e0ac45', deep: '#12464e', green: '#1c786c', sand: '#e9d3a2', paper: '#fffaf0', note: '#d9693f',
           shadow: '#17383e', ground: .2, key: 2.5, fill: .8, env: .6, exposure: 1.02 },
  dark:  { first: '#b0d0c6', last: '#197065', top: '#efe8d6', gold: '#e2b550', deep: '#1c5a63', green: '#2c8577', sand: '#dcc48f', paper: '#f7f0e2', note: '#e07b52',
           shadow: '#000a0d', ground: .5, key: 2.1, fill: .45, env: .48, exposure: .98 },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = t => t * t * (3 - 2 * t);
const settle = t => { const s = t - 1; return 1 + 2.2 * s * s * s + 1.2 * s * s; }; // Overshoots slightly, then rests.
const heightOf = i => LOW + RISE * i;

// stages: [{ year, things: [object name, ...] }, ...] from the first to the latest.
export async function createPath(canvas, { theme = 'light', stages }) {
  const COUNT = stages.length;
  const load = new TextureLoader();
  const image = src => load.loadAsync(src).then(t => { t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; });
  const [first, second, { card, pose }] = await Promise.all([
    image('/Assets/books/bilingual-front-small.webp'), image('/Assets/books/human-ai-front-small.webp'),
    paperAmr(['stand', 'walk', 'stride', 'wave', 'explain'], TALL),
  ]);

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const environment = scene.environment = studio(renderer);
  const camera = new PerspectiveCamera(17, 1, 100, 12000);
  const ambient = new AmbientLight('#fff8ea'), key = new DirectionalLight('#fff3dc');
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 1024);
  key.shadow.radius = 4; key.shadow.bias = -.0005; key.shadow.normalBias = .8;
  const floor = new Mesh(new PlaneGeometry(6000, 2400), new ShadowMaterial());
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(ambient, key, key.target, floor);

  // One material for each colour, shared by everything that uses it.
  const satin = (roughness, clearcoat = .3) => new MeshPhysicalMaterial({ roughness, clearcoat, clearcoatRoughness: .4 });
  const paint = { top: satin(.6, .1), gold: new MeshStandardMaterial({ metalness: .55, roughness: .34 }), deep: satin(.4), sand: satin(.6, .1),
                  paper: satin(.8, 0), note: satin(.6, .1), green: satin(.4),
                  glass: new MeshPhysicalMaterial({ color: '#e8f4f0', roughness: .08, transparent: true, opacity: .32, depthWrite: false }) };
  const steps = stages.map(() => satin(.5, .25)), labels = [];
  const group = (...parts) => { const g = new Group(); g.add(...parts); return g; };
  const slab = (w, d, r, h, material, y = 0) => {
    const m = new Mesh(new ExtrudeGeometry(roundedBox(w - 2, d - 2, r), { depth: h - 2, bevelSize: 1, bevelThickness: 1, bevelSegments: 3, curveSegments: 10 }), material);
    m.position.y = y + 1;
    m.rotation.x = -Math.PI / 2;
    m.castShadow = m.receiveShadow = true;
    return m;
  };

  const make = careerObjects(paint, [first, second]);
  const stairs = stages.map((stage, i) => {
    const high = heightOf(i), g = new Group();
    g.position.x = i * PITCH;
    const label = new Mesh(new PlaneGeometry(128, 32), new MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false }));
    label.position.set(0, high - 30, DEEP / 2 + .4);
    labels.push(label);
    const places = PLACES[Math.min(7, stage.things.length)] || PLACES[7];
    const things = stage.things.map((name, n) => {
      const object = make(name), place = places[n];
      if (!object || !place) return null;
      const holder = group(object), turn = -place[0] * .002 - .04;
      holder.position.set(place[0], high, place[1]);
      // Its size, to find it under a finger.
      let wide = 0, tall = 0;
      for (const part of object.children) { part.geometry.computeBoundingBox(); const b = part.geometry.boundingBox; wide = Math.max(wide, b.max.x, -b.min.x); tall = Math.max(tall, b.max.y); }
      g.add(holder);
      return { holder, turn, wide, tall, lift: 0, spin: 1, x: place[0], z: place[1] };
    });
    g.add(slab(WIDE, DEEP, 9, high - 8, steps[i]), slab(WIDE + 2, DEEP + 2, 10, 3, paint.gold, high - 8.6), slab(WIDE + 4, DEEP + 4, 11, 6.4, paint.top, high - 6.4), label);
    if (i < COUNT - 1) {
      const gap = PITCH - WIDE;
      for (const n of [0, 1]) {
        const top = high + RISE * (n + 1) / 3, tread = slab(gap / 2 - 3, 48, 4, top - 5, steps[i]), cover = slab(gap / 2 - 1.6, 50, 4.6, 5, paint.top, top - 5);
        for (const part of [tread, cover]) { part.position.x = WIDE / 2 + gap * (n + .5) / 2 + (n ? .4 : 1.6); part.position.z = LANE; g.add(part); }
      }
    }
    scene.add(g);
    return { group: g, things };
  });

  const length = PITCH * (COUNT - 1) + WIDE + 28;
  const base = group(slab(length, DEEP + 28, 14, 9, paint.deep, -11), slab(length + 2, DEEP + 30, 15, 2.6, paint.gold, -2.6));
  base.position.x = PITCH * (COUNT - 1) / 2;
  floor.position.y = -11;
  scene.add(base);

  // A gold ring marks the object that is open.
  const halo = new Mesh(new TorusGeometry(1, .036, 10, 60).rotateX(Math.PI / 2), paint.gold);
  halo.visible = false;
  scene.add(halo);

  const foot = slab(30, 30, 14, 2.6, paint.green);
  const walker = group(card, foot);
  walker.position.z = LANE;
  scene.add(walker);

  // The ground under him: flat on a step, two treads in between.
  function ground(x) {
    const u = clamp(x / PITCH, 0, COUNT - 1), i = Math.max(0, Math.min(COUNT - 2, Math.floor(u)));
    const within = (u - i) * PITCH, edge = WIDE / 2, gap = PITCH - WIDE;
    let level = 0;
    for (const at of [edge, edge + gap / 2, edge + gap]) level += smooth(clamp((within - at + 7) / 14, 0, 1)) / 3;
    return heightOf(i) + RISE * level;
  }

  const state = { x: 0, y: 0 };
  let selected = 0, open = -1, close = false, hover = -1, from = 0, spot = 0, setOff = 0, time = 0, rising = 0, aspect = 2.2, last = 0;
  let look = null, ringed = null, ring = 0, arriving = false;

  const target = () => selected * PITCH + REST;
  const thingAt = (stage, n) => stairs[stage]?.things[n] || null;

  // Raises the steps one by one ahead of him, while he walks from the first to the chosen one.
  function enter(now, animate, stage, thing) {
    rising = animate ? now : now - 1e6;
    spot = 0;
    arriving = animate;
    close = stage >= 0;
    selected = close ? stage : COUNT - 1;
    open = thing;
    walk(now + 500, animate, 640);
  }
  function walk(now, animate, pace = 380) {
    from = spot;
    const far = Math.abs(target() - from) / PITCH;
    setOff = now;
    time = animate ? pace * far + 420 * Math.sqrt(far) : 0;
    if (!animate) spot = target();
  }
  // Goes to a step and opens one of its objects. A step of -1 shows the whole flight again.
  function go(stage, thing, now, animate) {
    const same = close && stage === selected && thing === open;
    arriving = false;
    close = stage >= 0;
    if (same || !close) return;
    if (stage !== selected) { selected = stage; walk(now, animate); }
    open = thing;
    const chosen = thingAt(stage, thing);
    if (chosen) chosen.spin = 0;
  }

  function setTheme(name) {
    const t = THEMES[name] || THEMES.light;
    for (const k of ['top', 'gold', 'deep', 'sand', 'paper', 'note', 'green']) paint[k].color.set(t[k]);
    steps.forEach((material, i) => { material.color.set(t.first).lerp(floor.material.color.set(t.last), Math.pow(i / Math.max(1, COUNT - 1), .85)); });
    labels.forEach((label, i) => {
      label.material.map?.dispose();
      label.material.map = drawn(512, 128, (c, w, h) => {
        c.fillStyle = i < COUNT * .45 ? '#0f3d42' : '#fffaf0'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '600 92px "Source Serif 4", Georgia, serif';
        c.fillText(stages[i].year, w / 2, h / 2 + 4);
      });
      label.material.needsUpdate = true;
    });
    floor.material.color.set(t.shadow); floor.material.opacity = t.ground;
    key.intensity = t.key; ambient.intensity = t.fill;
    scene.environmentIntensity = t.env; renderer.toneMappingExposure = t.exposure;
  }
  // beside: the share of the view, from its left, that the card covers.
  let beside = 0;
  function resize(width, height, ratio) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    aspect = width / height;
    look = null;
  }

  const corner = new Vector3();
  function covers(px, py, x, y, z, wide, tall, deep = 0) {
    let l = 1e9, r = -1e9, t = 1e9, b = -1e9;
    for (const dx of [-wide, wide]) for (const dy of [0, tall]) for (const dz of [-deep, deep]) {
      corner.set(x + dx, y + dy, z + dz).project(camera);
      const u = corner.x / 2 + .5, v = .5 - corner.y / 2;
      l = Math.min(l, u); r = Math.max(r, u); t = Math.min(t, v); b = Math.max(b, v);
    }
    return px >= l && px <= r && py >= t && py <= b;
  }
  // What is under a point, given as fractions of the view: a step, and an object on it or -1.
  function hit(px, py) {
    let best = null;
    stairs.forEach((stair, stage) => stair.things.forEach((t, thing) => {
      if (!t || (best && best.z > t.z)) return;
      if (covers(px, py, stage * PITCH + t.x, heightOf(stage), t.z, Math.max(13, t.wide * .9), t.tall)) best = { stage, thing, z: t.z };
    }));
    if (best) return best;
    for (let stage = 0; stage < COUNT; stage++) if (covers(px, py, stage * PITCH, 0, 0, WIDE / 2, heightOf(stage), DEEP / 2)) return { stage, thing: -1 };
    return { stage: -1, thing: -1 };
  }

  // Where the camera looks: the middle of the view, how much of the scene fits across it, and from what side.
  function aim() {
    if (close) {
      const wide = Math.max(WIDE + 64, 214 * aspect * (1 - beside)) / (1 - beside);
      // On the way in, it follows him up from a little further back.
      const w = arriving ? wide * 1.3 : wide, x = arriving ? spot - REST + 40 : selected * PITCH;
      return { x: x + 4 - w * beside / 2, y: (arriving ? ground(spot) : heightOf(selected)) + (beside ? 4 : 10), w, yaw: -.2, pitch: .42 };
    }
    const middle = (COUNT - 1) / 2 * PITCH;
    // A tall view looks along the flight, so all of it still fits.
    if (aspect < 1.4) return { x: middle, y: 150, w: 1060, yaw: -1.02, pitch: .34 };
    return { x: middle - 30, y: 150, w: Math.max(PITCH * COUNT + 110, 480 * aspect), yaw: -.3, pitch: .3 };
  }

  // Draws one frame and says whether anything is still moving.
  function render(now, animate = true) {
    const dt = animate ? clamp(now - last, 0, 250) / 1000 : 10;
    last = now;
    let busy = false;
    stairs.forEach((stair, i) => {
      const t = animate ? clamp((now - rising - i * STAGGER) / GROW, 0, 1) : 1;
      if (t < 1) busy = true;
      stair.group.visible = t > 0;
      stair.group.scale.y = Math.max(.001, smooth(t));
      stair.things.forEach((thing, n) => {
        if (!thing) return;
        const u = animate ? clamp((now - rising - i * STAGGER - GROW * .55 - n * 60) / GROW, 0, 1) : 1;
        if (u < 1) busy = true;
        thing.holder.scale.setScalar(Math.max(.001, settle(u)));
        const raise = close && i === selected && n === open ? 1 : i * 100 + n === hover ? .3 : 0;
        thing.lift += (raise - thing.lift) * (1 - Math.exp(-dt * 9));
        if (Math.abs(raise - thing.lift) < .004) thing.lift = raise; else busy = true;
        // The one that opens turns once to show itself from all sides.
        if (thing.spin < 1) { thing.spin = animate ? Math.min(1, thing.spin + dt / 1.5) : 1; busy = true; }
        thing.holder.position.y = heightOf(i) + thing.lift * LIFT;
        thing.holder.rotation.y = thing.turn + smooth(thing.spin) * Math.PI * 2;
      });
    });
    const shown = close ? thingAt(selected, open) : null, full = shown ? 1 : 0;
    if (shown && ringed !== shown) { ringed = shown; ring = 0; }
    ring += (full - ring) * (1 - Math.exp(-dt * 9));
    if (Math.abs(full - ring) < .004) ring = full; else busy = true;
    halo.visible = ring > .01;
    if (halo.visible) {
      halo.position.set(ringed.holder.parent.position.x + ringed.x, heightOf(stairs.findIndex(stair => stair.things.includes(ringed))) + 1.2, ringed.z);
      halo.scale.setScalar(clamp(ringed.wide + 4, 18, 36) * ring);
    }

    const goal = target(), t = time && animate ? clamp((now - setOff) / time, 0, 1) : 1;
    spot = from + (goal - from) * smooth(t);
    const walking = t > 0 && t < 1;
    if (t < 1) busy = true; else arriving = false;
    const stride = Math.abs(spot - from) / 21;
    pose(walking ? (Math.floor(stride) % 2 ? 'walk' : 'stride') : t < 1 ? 'stand' : close ? 'explain' : 'wave', walking && goal < from);
    const grown = clamp((now - rising) / GROW, 0, 1);
    walker.visible = !animate || grown > .5;
    walker.position.set(spot, ground(spot) * (animate ? smooth(grown) : 1) + (walking ? Math.abs(Math.sin(stride * Math.PI)) * 3.4 : 0), LANE);
    card.rotation.z = walking ? Math.sin(stride * Math.PI) * .035 : 0;

    const want = aim();
    look ||= want;
    const ease = 1 - Math.exp(-dt * (arriving ? 6 : 3.6));
    for (const k in look) {
      look[k] += (want[k] - look[k]) * ease;
      if (Math.abs(want[k] - look[k]) > (k === 'yaw' || k === 'pitch' ? .001 : .2)) busy = true; else look[k] = want[k];
    }
    const half = Math.tan(camera.fov * Math.PI / 360);
    const far = look.w / 2 / (half * aspect), yaw = look.yaw + state.x * .12, pitch = look.pitch + state.y * .06;
    camera.aspect = aspect;
    camera.position.set(look.x + Math.sin(yaw) * Math.cos(pitch) * far, look.y + Math.sin(pitch) * far, Math.cos(yaw) * Math.cos(pitch) * far);
    camera.lookAt(look.x, look.y, 0);
    camera.updateProjectionMatrix();
    walker.rotation.y = yaw * .8;
    const reach = Math.min(length / 2 + 160, look.w / 2 + 170);
    key.target.position.set(look.x, 60, 0);
    key.position.set(look.x - 230 + state.x * 50, 560, 420);
    Object.assign(key.shadow.camera, { left: -reach, right: reach, top: 360, bottom: -330, near: 60, far: 1500 });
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
  const compile = () => renderer.compileAsync(scene, camera);
  return {
    compile, state, enter, go, setTheme, resize, render, hit, dispose,
    keepClear(share) { beside = share; },
    point(at) { const was = hover; hover = at && at.thing >= 0 ? at.stage * 100 + at.thing : -1; return was !== hover; },
  };
}
