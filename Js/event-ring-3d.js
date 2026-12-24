// The events Amr has spoken at, as photos standing on a turntable around him. Loaded by event-ring.js.
import {
  AmbientLight, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial,
  MeshStandardMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, SRGBColorSpace, Scene, ShadowMaterial, ShapeGeometry,
  TextureLoader, Vector2, Vector3, WebGLRenderer,
} from './vendor/three-0.188.0/three.min.js';
import { paperAmr } from './paper-amr-3d.js';
import { roundedBox, studio } from './studio-3d.js';

const RADIUS = 262, WIDE = 99, HIGH = 66, FRAME = 4, COLUMNS = 4; // COLUMNS as in scripts/art/events.js.
const PODIUM = 88;
const THEMES = {
  light: { top: '#fdf8ec', gold: '#e0ac45', deep: '#12464e', green: '#1c786c', paper: '#fffdf6', shadow: '#17383e', ground: .2, key: 2.4, fill: .85, env: .6, exposure: 1.02, photo: 1 },
  dark:  { top: '#e9e2d0', gold: '#e2b550', deep: '#1c5a63', green: '#2c8577', paper: '#f3ecdc', shadow: '#000a0d', ground: .5, key: 2, fill: .5, env: .48, exposure: .98, photo: .94 },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = t => t * t * (3 - 2 * t);
const TURN = Math.PI * 2;

export async function createRing(canvas, { theme = 'light', count, start = 0 }) {
  const [sheet, { card, pose }] = await Promise.all([
    new TextureLoader().loadAsync('/Assets/events.webp').then(t => { t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; }),
    paperAmr(['stand', 'wave', 'explain'], 122),
  ]);
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), environment = scene.environment = studio(renderer);
  const camera = new PerspectiveCamera(19, 1, 100, 9000);
  const ambient = new AmbientLight('#fff8ea'), key = new DirectionalLight('#fff3dc');
  key.position.set(-240, 620, 420);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 4; key.shadow.bias = -.0005; key.shadow.normalBias = .7;
  Object.assign(key.shadow.camera, { left: -440, right: 440, top: 420, bottom: -400, near: 100, far: 1500 });
  const floor = new Mesh(new PlaneGeometry(5000, 4000), new ShadowMaterial());
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -22;
  floor.receiveShadow = true;
  scene.add(ambient, key, key.target, floor);

  const satin = (roughness, clearcoat = .3) => new MeshPhysicalMaterial({ roughness, clearcoat, clearcoatRoughness: .4 });
  const paint = { top: satin(.6, .1), gold: new MeshStandardMaterial({ metalness: .6, roughness: .32 }), deep: satin(.4), green: satin(.4), paper: satin(.75, 0) };
  const photo = new MeshBasicMaterial({ map: sheet, toneMapped: false });
  const solid = (geometry, material, y = 0) => { const m = new Mesh(geometry, material); m.position.y = y; m.castShadow = m.receiveShadow = true; return m; };
  const drum = (r, h, y, material, r2 = r) => solid(new CylinderGeometry(r2, r, h, 120), material, y + h / 2);
  const OUT = RADIUS + 58;
  const turntable = new Group();
  turntable.add(drum(OUT - 5, 14, -22, paint.deep, OUT), drum(OUT + 1, 3, -8, paint.gold), drum(OUT - 1, 5, -5, paint.top));
  scene.add(turntable);
  // His own stage in the middle stays still.
  const profile = [[87, PODIUM - 6], [87, PODIUM - 3], [84, PODIUM], [0, PODIUM]].map(p => new Vector2(...p));
  scene.add(solid(new LatheGeometry(profile, 80), paint.top), drum(88, 3, PODIUM - 9, paint.gold), drum(94, PODIUM - 9, 0, paint.green, 85));
  const amr = new Group();
  amr.add(card, drum(19, 3, 0, paint.green));
  card.position.y += 3;
  amr.position.set(0, PODIUM, 6);
  scene.add(amr);

  const back = new ExtrudeGeometry(roundedBox(WIDE + FRAME * 2, HIGH + FRAME * 2, 6), { depth: 2.4, bevelSize: .7, bevelThickness: .7, bevelSegments: 2, curveSegments: 8 });
  const rear = new ShapeGeometry(roundedBox(WIDE, HIGH, 4), 8);
  const foot = new CylinderGeometry(9, 10, 5, 32), rows = Math.ceil(count / COLUMNS);
  const cards = Array.from({ length: count }, (_, i) => {
    const front = new PlaneGeometry(WIDE, HIGH), uv = front.attributes.uv;
    const u = i % COLUMNS, v = Math.floor(i / COLUMNS);
    for (let n = 0; n < uv.count; n++) uv.setXY(n, (u + .004 + uv.getX(n) * .992) / COLUMNS, 1 - (v + .996 - uv.getY(n) * .992) / rows);
    const picture = new Mesh(front, photo), board = new Mesh(back, paint.paper), lining = new Mesh(rear, paint.green), base = solid(foot, paint.gold, 2.5), upper = new Group(), whole = new Group();
    picture.position.set(0, HIGH / 2 + FRAME, 3.4);
    board.position.y = HIGH / 2 + FRAME;
    board.castShadow = board.receiveShadow = true;
    lining.position.set(0, HIGH / 2 + FRAME, -.8);
    lining.rotation.y = Math.PI;
    lining.receiveShadow = true;
    upper.add(board, picture, lining);
    upper.position.y = 4;
    whole.add(upper, base);
    scene.add(whole);
    return { whole, upper, base, grow: 0 };
  });

  const state = { x: 0, y: 0 };
  // place counts cards, and may run past the last one or below the first.
  let place = start - 4, goal = start, speed = 0, held = false, aspect = 2.4, last = 0, born = 0, hover = -1;
  const step = TURN / count, wrap = i => ((i % count) + count) % count;

  function setTheme(name) {
    const t = THEMES[name] || THEMES.light;
    for (const k in paint) paint[k].color.set(t[k]);
    photo.color.setScalar(t.photo);
    floor.material.color.set(t.shadow); floor.material.opacity = t.ground;
    key.intensity = t.key; ambient.intensity = t.fill;
    scene.environmentIntensity = t.env; renderer.toneMappingExposure = t.exposure;
  }
  function resize(width, height, ratio) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    aspect = camera.aspect = width / height;
  }
  function enter(now, animate) { born = animate ? now : now - 1e6; if (!animate) place = goal; }
  // Turns the short way round to a photo.
  function go(index) {
    let far = wrap(index - goal);
    if (far > count / 2) far -= count;
    goal = Math.round(goal) + far;
  }
  const drag = (cards_, now) => { held = true; place = goal = cards_; last = now; };
  // Lets go: it runs on a little and stops at a photo, whose number it returns.
  function drop(flick) { held = false; goal = Math.round(place + clamp(flick, -4, 4)); return wrap(goal); }

  const corner = new Vector3();
  function hit(px, py) {
    let best = -1, near = -1e9;
    cards.forEach(({ upper, whole }, i) => {
      if (whole.position.z < 40) return; // Only photos that face the visitor.
      let l = 9, r = -9, t = 9, b = -9;
      for (const x of [-1, 1]) for (const y of [0, HIGH + FRAME * 2]) {
        corner.set(x * (WIDE / 2 + FRAME), y, 0).applyMatrix4(upper.matrixWorld).project(camera);
        l = Math.min(l, corner.x); r = Math.max(r, corner.x); t = Math.min(t, -corner.y); b = Math.max(b, -corner.y);
      }
      const x = px * 2 - 1, y = py * 2 - 1;
      if (x >= l && x <= r && y >= t && y <= b && whole.position.z > near) { near = whole.position.z; best = i; }
    });
    return best;
  }

  function render(now, animate = true) {
    const dt = animate ? clamp(now - last, 0, 60) / 1000 : 10;
    last = now;
    let busy = held;
    if (!held) {
      if (animate) {
        speed += ((goal - place) * 34 - speed * 9.5) * dt;
        place += speed * dt;
        if (Math.abs(goal - place) > .001 || Math.abs(speed) > .004) busy = true; else { place = goal; speed = 0; }
      } else place = goal;
    }
    const age = animate ? (now - born) / 1000 : 99;
    if (age < 2) busy = true;
    turntable.rotation.y = -place * step;
    const open = wrap(Math.round(place));
    cards.forEach((card, i) => {
      let off = wrap(i - place);
      if (off > count / 2) off -= count;
      const chosen = clamp(1 - Math.abs(off) * 1.25, 0, 1), want = smooth(chosen) + (i === hover && i !== open ? .12 : 0);
      card.grow += (want - card.grow) * (1 - Math.exp(-dt * 12));
      if (Math.abs(want - card.grow) > .003) busy = true;
      const angle = off * step, r = RADIUS + card.grow * 46, scale = 1 + card.grow * .86;
      // The neighbours make room for the photo in front.
      const aside = angle + Math.sign(off) * .2 * clamp(1.4 - Math.abs(Math.abs(off) - 1), 0, 1) * Math.min(1, Math.abs(off));
      const up = animate ? smooth(clamp((age - .15 - Math.abs(off) * .07) / .6, 0, 1)) : 1;
      card.whole.position.set(Math.sin(aside) * r, 0, Math.cos(aside) * r);
      card.whole.rotation.y = aside * (1 - card.grow);
      card.whole.scale.setScalar(Math.max(.001, scale * up));
      card.upper.rotation.x = -.05 - (1 - up) * 1.2;
    });
    pose(age < 2 ? 'wave' : Math.abs(speed) > .5 || held ? 'stand' : 'explain', false);

    // A narrow view comes closer and lets the sides of the ring run out of the picture.
    const half = Math.tan(camera.fov * Math.PI / 360), across = Math.max(clamp(aspect * 330, 372, 830), 308 * aspect), distance = across / 2 / (half * aspect);
    const yaw = state.x * .14, pitch = .25 + state.y * .06;
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * distance, 76 + Math.sin(pitch) * distance, 90 + Math.cos(yaw) * Math.cos(pitch) * distance);
    camera.lookAt(0, 76, 90);
    camera.updateProjectionMatrix();
    amr.rotation.y = yaw * .8;
    renderer.render(scene, camera);
    return busy;
  }
  function dispose() {
    scene.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose(); } });
    environment.dispose();
    key.shadow.map?.dispose();
    renderer.dispose();
  }
  setTheme(theme);
  const compile = () => renderer.compileAsync(scene, camera);
  return {
    compile, state, enter, go, drag, drop, hit, setTheme, resize, render, dispose,
    at: () => place,
    point(i) { const was = hover; hover = i; return was !== i; },
  };
}
