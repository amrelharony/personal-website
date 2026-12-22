// A conference stage that plays the sessions on the Speaking page. Loaded by talk-stage.js.
//
// The photos hang from a curved rail and glide past as the visitor browses. The set below
// matches the format of the session, and every session has a seat in the audience.
import {
  AmbientLight, BoxGeometry, Color, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, InstancedMesh, Matrix4,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, Quaternion, Scene, ShadowMaterial, Shape, SphereGeometry,
  TorusGeometry, Vector3, WebGLRenderer,
} from './vendor/three-0.188.0/three.min.js';
import { paperAmr } from './paper-amr-3d.js';
import { drawn, roundedBox, studio } from './studio-3d.js';

const WIDE = 330, HIGH = 220, MIDDLE = 236;       // A screen, and the height of its centre.
const RADIUS = 640, STEP = .575;                  // The rail, and the angle from one screen to the next.
const DECK = 22, TALL = 84, FRONT = 62;           // The stage floor, him, and how far forward he stands.
const POOL = 5, KEEP = 4;                         // Screens drawn at once, and photos kept on each side.
const VIEW = 446;                                 // Height of the view.
export const TRAVEL = Math.sin(STEP) * RADIUS / VIEW; // From one screen to the next, as a share of the view's height.

const THEMES = {
  light: { deck: '#fbf4e4', side: '#0b5f57', gold: '#e0ac45', slat: '#d3e5dc', screen: '#12464e', chair: '#1c786c', cushion: '#fdf3dc', seat: '#2b8174', here: '#eeb340',
           shadow: '#17383e', ground: .2, key: 2.3, fill: .85, env: .6, exposure: 1.02 },
  dark:  { deck: '#d9cfb6', side: '#0d5a53', gold: '#e2b550', slat: '#2a5358', screen: '#071d22', chair: '#2c8577', cushion: '#efe6cf', seat: '#1f6a62', here: '#f2bd4c',
           shadow: '#000a0d', ground: .5, key: 1.7, fill: .34, env: .4, exposure: .98 },
};
// Where he stands and what he does for each format.
const SPOTS = { panel: [-126, 'stand'], talk: [-14, 'explain'], conversation: [-84, 'stand'] };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = t => t * t * (3 - 2 * t);

export async function createStage(canvas, { theme = 'light', sessions }) {
  const { card, pose } = await paperAmr(['stand', 'explain', 'walk', 'stride'], TALL);
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const environment = scene.environment = studio(renderer);
  const camera = new PerspectiveCamera(20, 1, 100, 6000);
  const ambient = new AmbientLight('#fff8ea'), key = new DirectionalLight('#fff3dc');
  key.position.set(-260, 620, 640);
  key.target.position.set(0, 60, 20);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 1024);
  key.shadow.radius = 4; key.shadow.bias = -.0005; key.shadow.normalBias = .8;
  Object.assign(key.shadow.camera, { left: -520, right: 520, top: 330, bottom: -330, near: 200, far: 1700 });
  const floor = new Mesh(new PlaneGeometry(4000, 2000), new ShadowMaterial());
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(ambient, key, key.target, floor);

  const satin = (roughness, clearcoat = .3) => new MeshPhysicalMaterial({ roughness, clearcoat, clearcoatRoughness: .4 });
  const paint = { deck: satin(.32, .5), side: satin(.5), gold: new MeshStandardMaterial({ metalness: .55, roughness: .34 }), slat: satin(.7, .1),
                  screen: satin(.4), chair: satin(.55, .2), cushion: satin(.8, 0) };
  const mesh = (geometry, material, x = 0, y = 0, z = 0) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
  const box = (w, h, d, material, x, y, z) => mesh(new BoxGeometry(w, h, d), material, x, y + h / 2, z);
  const rod = (r, h, material, x, y, z, top = r) => mesh(new CylinderGeometry(top, r, h, 28), material, x, y + h / 2, z);
  const group = (...parts) => { const g = new Group(); g.add(...parts); return g; };
  // A slab lying flat, with soft edges.
  const flat = (shape, h, material, y) => {
    const m = mesh(new ExtrudeGeometry(shape, { depth: h - 2, bevelSize: 1, bevelThickness: 1, bevelSegments: 3, curveSegments: 40 }), material, 0, y + 1, 0);
    m.rotation.x = -Math.PI / 2;
    return m;
  };
  const cushion = (w, h, d, material, x, y, z) => {
    const m = flat(roundedBox(w - 2, d - 2, Math.min(w, d) * .22), h, material, y);
    m.position.x = x; m.position.z = z;
    return m;
  };

  // The stage: a deck that bows towards the audience, with a gold lip and small footlights.
  const outline = grow => {
    const s = new Shape(), a = 470 + grow;
    s.moveTo(-a, 100 + grow); s.lineTo(a, 100 + grow); s.lineTo(a, -48 - grow);
    s.quadraticCurveTo(0, -162 - grow, -a, -48 - grow);
    s.closePath();
    return s;
  };
  scene.add(flat(outline(0), DECK - 5, paint.side, 0), flat(outline(1.5), 3, paint.gold, DECK - 6.4), flat(outline(3), 5, paint.deck, DECK - 5));
  const bulbs = new InstancedMesh(new SphereGeometry(2.3, 14, 10), new MeshBasicMaterial({ color: '#ffe7a8', toneMapped: false }), 27), at = new Matrix4();
  for (let i = 0; i < 27; i++) {
    const t = (i + .5) / 27, a = 470;
    bulbs.setMatrixAt(i, at.makeTranslation(a * (1 - 2 * t), DECK / 2 - 1, 48 * (1 - t) ** 2 + 2 * 162 * t * (1 - t) + 48 * t * t + 2));
  }
  scene.add(bulbs);

  // Behind it, a curved wall of slats, and the rail the screens hang from.
  const slats = new InstancedMesh(new ExtrudeGeometry(roundedBox(31, 330, 6), { depth: 8, bevelSize: 1.5, bevelThickness: 1.5, bevelSegments: 2 }), paint.slat, 41);
  const turn = new Quaternion(), up = new Vector3(0, 1, 0), spot = new Vector3(), one = new Vector3(1, 1, 1);
  for (let i = 0; i < 41; i++) {
    const a = (i - 20) * .0525, r = RADIUS + 74;
    slats.setMatrixAt(i, at.compose(spot.set(Math.sin(a) * r, DECK + 165, RADIUS - Math.cos(a) * r), turn.setFromAxisAngle(up, -a), one));
  }
  slats.receiveShadow = true;
  const arc = 2.3, rail = new Mesh(new TorusGeometry(RADIUS, 3.2, 12, 90, arc).rotateZ(-(Math.PI + arc) / 2).rotateX(Math.PI / 2), paint.gold);
  rail.position.set(0, MIDDLE + HIGH / 2 + 22, RADIUS);
  scene.add(slats, rail);

  // The set for each format.
  function chair(x, z, face) {
    const g = group(
      cushion(34, 8, 30, paint.chair, 0, 9, 0), cushion(29, 5, 25, paint.cushion, 0, 17, 2),
      box(32, 25, 6, paint.chair, 0, 14, -14), box(5, 14, 27, paint.chair, -17, 14, 0), box(5, 14, 27, paint.chair, 17, 14, 0));
    for (const dx of [-13, 13]) for (const dz of [-11, 11]) g.add(rod(1.3, 9, paint.gold, dx, 0, dz));
    g.position.set(x, 0, z); g.rotation.y = face;
    return g;
  }
  const table = (x, z) => { const g = group(rod(13, 2, paint.cushion, 0, 19, 0), rod(1.5, 19, paint.gold, 0, 0, 0), rod(8, 1.6, paint.gold, 0, 0, 0), rod(2.2, 7, paint.side, 4, 21, 2, 2.6)); g.position.set(x, 0, z); return g; };
  function lectern(x, z) {
    const top = box(40, 3, 24, paint.gold, 0, 48, 1), mic = rod(.9, 17, paint.side, 9, 50, -2);
    top.rotation.x = .2; mic.rotation.x = .25;
    const g = group(box(24, 46, 15, paint.side, 0, 2, 0), box(32, 3, 22, paint.gold, 0, 0, 0), box(15, 15, 1.2, paint.gold, 0, 20, 7.6), top, mic, mesh(new SphereGeometry(3, 18, 14), paint.cushion, 9, 67, 2));
    g.position.set(x, 0, z);
    return g;
  }
  const sets = {
    panel: group(chair(-66, 52, .14), chair(-18, 46, .05), chair(30, 46, -.05), chair(78, 52, -.14), table(122, 58)),
    talk: group(lectern(48, 56)),
    conversation: group(chair(-24, 52, .42), table(18, 60), chair(60, 52, -.42)),
  };
  for (const set of Object.values(sets)) { set.position.y = DECK; set.userData.size = 0; set.visible = false; scene.add(set); }

  const walker = group(card, rod(14, 2.4, paint.side, 0, 0, 1));
  walker.position.set(SPOTS.panel[0], DECK, FRONT);
  scene.add(walker);

  // One seat for each session, seen from behind.
  const seatColors = [new Color(), new Color()], tint = new Color();
  const seats = new InstancedMesh(new ExtrudeGeometry(roundedBox(20, 27, 7), { depth: 5, bevelSize: 1.4, bevelThickness: 1.4, bevelSegments: 3 }), new MeshPhysicalMaterial({ roughness: .5, clearcoat: .25, clearcoatRoughness: .4 }), sessions.length);
  seats.castShadow = seats.receiveShadow = true;
  seats.frustumCulled = false;
  const front = Math.ceil(sessions.length / 2);
  const places = sessions.map((_, i) => {
    const row = i < front ? 0 : 1, n = row ? sessions.length - front : front, k = row ? i - front : i;
    const r = row ? 580 : 512, a = (k - (n - 1) / 2) * (row ? .0485 : .0515);
    return { x: Math.sin(a) * r, y: row ? 17 : 23, z: Math.cos(a) * r - 340, a, size: 0, goal: 1, glow: 0 };
  });
  scene.add(seats);

  // Screens. Five are enough: the one in the middle and two on each side, reused as they pass.
  const waiting = drawn(6, 4, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#1b5a5c'); g.addColorStop(1, '#0a2f36'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const fade = drawn(128, 64, (c, w, h) => {
    const down = c.createLinearGradient(0, 0, 0, h), across = c.createLinearGradient(0, 0, w, 0);
    down.addColorStop(0, '#585858'); down.addColorStop(.8, '#000');
    c.fillStyle = down; c.fillRect(0, 0, w, h);
    for (const [at, shade] of [[0, '#000'], [.2, '#fff'], [.8, '#fff'], [1, '#000']]) across.addColorStop(at, shade);
    c.globalCompositeOperation = 'multiply'; c.fillStyle = across; c.fillRect(0, 0, w, h);
  }, false);
  const frame = new ExtrudeGeometry(roundedBox(WIDE + 12, HIGH + 12, 7), { depth: 6, bevelSize: 1, bevelThickness: 1, bevelSegments: 2 });
  const trim = new ExtrudeGeometry(roundedBox(WIDE + 17, HIGH + 17, 9), { depth: 3, bevelSize: 1, bevelThickness: 1, bevelSegments: 2 });
  const face = new PlaneGeometry(WIDE, HIGH), cable = new CylinderGeometry(.9, .9, 20, 8);
  const screens = Array.from({ length: POOL }, () => {
    const picture = new Mesh(face, new MeshBasicMaterial({ map: waiting, toneMapped: false }));
    picture.position.z = 7.3;
    const back = mesh(frame, paint.screen), edge = mesh(trim, paint.gold, 0, 0, -3);
    // The picture shining on the polished floor.
    const gleam = new Mesh(new PlaneGeometry(WIDE, 74), new MeshBasicMaterial({ map: waiting, alphaMap: fade, transparent: true, depthWrite: false, toneMapped: false }));
    gleam.rotation.x = -Math.PI / 2;
    gleam.position.set(0, DECK + .5 - MIDDLE, 42);
    const g = group(edge, back, picture, gleam, mesh(cable, paint.gold, -110, HIGH / 2 + 17, 2), mesh(cable, paint.gold, 110, HIGH / 2 + 17, 2));
    scene.add(g);
    return { group: g, picture, gleam, shows: 0, used: false };
  });

  const photos = new Map();
  let changed = () => {}, closed = false;
  function photo(index) {
    let entry = photos.get(index);
    if (entry) return entry.map;
    entry = { map: null };
    photos.set(index, entry);
    const image = new Image();
    image.src = sessions[index].src;
    image.decode().then(() => {
      if (closed || photos.get(index) !== entry) return;
      entry.map = drawn(840, 560, (c, w, h) => {
        const fit = Math.min(w / image.naturalWidth, h / image.naturalHeight), cover = Math.max(w / image.naturalWidth, h / image.naturalHeight);
        const put = k => c.drawImage(image, (w - image.naturalWidth * k) / 2, (h - image.naturalHeight * k) / 2, image.naturalWidth * k, image.naturalHeight * k);
        // Photos of another shape sit on a dimmed copy of themselves instead of black bars.
        if (cover > fit * 1.02) { c.filter = 'blur(18px) brightness(.45)'; put(cover * 1.1); c.filter = 'none'; }
        put(cover > fit * 1.02 ? fit : cover);
      });
      changed();
    }, () => photos.delete(index));
    return null;
  }

  const state = { x: 0, y: 0 };
  let order = sessions.map((_, i) => i), goal = 0, now = 0, held = false, hover = -1, last = 0, aspect = 2;
  let stride = 0;

  // With three sessions or more the row goes round, so there is always one on each side.
  const round = () => order.length > 2;
  const which = i => round() ? order[((i % order.length) + order.length) % order.length] : order[i];

  // The sessions to browse, as places in the full list.
  function show(list, first = 0) {
    order = list;
    goal = now = clamp(first, 0, list.length - 1);
    places.forEach((place, i) => { place.goal = list.includes(i) ? 1 : 0; });
  }
  function go(index) {
    held = false;
    // The shorter way round.
    goal = round() ? index + order.length * Math.round((goal - index) / order.length) : clamp(index, 0, order.length - 1);
    // Skip most of a long trip, so it doesn't race past photos that haven't loaded.
    if (Math.abs(goal - now) > 3) now = goal - Math.sign(goal - now) * 3;
  }
  // Follows a finger. A short list gives way less past either end.
  function drag(to) {
    held = true;
    if (round()) { now = to; goal = Math.round(to); return; }
    const end = clamp(to, 0, order.length - 1);
    now = end + (to - end) * .3;
    goal = end;
  }

  function setTheme(name) {
    const t = THEMES[name] || THEMES.light;
    for (const k in paint) paint[k].color.set(t[k]);
    seatColors[0].set(t.seat); seatColors[1].set(t.here);
    floor.material.color.set(t.shadow); floor.material.opacity = t.ground;
    key.intensity = t.key; ambient.intensity = t.fill;
    scene.environmentIntensity = t.env; renderer.toneMappingExposure = t.exposure;
  }
  function resize(width, height, ratio) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    aspect = width / height;
  }

  const corner = new Vector3();
  const seen = (x, y, z, object) => { corner.set(x, y, z); if (object) object.localToWorld(corner); corner.project(camera); return [corner.x / 2 + .5, .5 - corner.y / 2]; };
  // What is under a point, given as fractions of the view: a place in the current list, or -1.
  function hit(px, py) {
    for (const screen of screens) {
      if (!screen.group.visible) continue;
      const [l, t] = seen(-WIDE / 2, HIGH / 2, 7, screen.group), [r, b] = seen(WIDE / 2, -HIGH / 2, 7, screen.group);
      if (px > Math.min(l, r) && px < Math.max(l, r) && py > t && py < b) return { index: order.indexOf(which(screen.shows)), screen: true };
    }
    let best = { index: -1 }, near = .034;
    places.forEach((place, i) => {
      if (!place.goal) return;
      const [x, y] = seen(place.x, place.y + 2, place.z), far = Math.hypot((x - px) * aspect, y - py) / Math.max(1, aspect * .6);
      if (far < near) { near = far; best = { index: order.indexOf(i), screen: false }; }
    });
    return best;
  }

  // Draws one frame and says whether anything is still moving.
  function render(time, animate = true) {
    const dt = animate ? clamp(time - last, 0, 250) / 1000 : 10;
    last = time;
    const ease = 1 - Math.exp(-dt * 6);
    let busy = false;
    if (!held) {
      now += (goal - now) * ease;
      if (Math.abs(goal - now) < .001) now = goal; else busy = true;
    }
    const middle = Math.round(now);
    screens.forEach(screen => { screen.used = false; });
    for (let i = middle - 2; i <= middle + 2; i++) {
      if (which(i) === undefined) continue;
      const screen = screens[((i % POOL) + POOL) % POOL], a = (i - now) * STEP;
      screen.used = true; screen.shows = i;
      const map = photo(which(i)) || waiting;
      if (screen.picture.material.map !== map) screen.picture.material.map = screen.gleam.material.map = map;
      screen.group.position.set(Math.sin(a) * RADIUS, MIDDLE, RADIUS - Math.cos(a) * RADIUS);
      screen.group.rotation.y = -a;
      // Screens at the side are dimmer.
      const light = 1 - .42 * Math.min(1, Math.abs(i - now));
      screen.picture.material.color.setScalar(light);
      screen.gleam.material.opacity = light * light;
    }
    for (const screen of screens) screen.group.visible = screen.used;
    const near = new Set();
    for (let i = middle - KEEP; i <= middle + KEEP; i++) near.add(which(i));
    for (const [index, entry] of photos) {
      if (near.has(index)) continue;
      entry.map?.dispose();
      photos.delete(index);
    }

    const here = which(Math.round(goal)), format = sessions[here].kind;
    for (const name in sets) {
      const set = sets[name], want = name === format && Object.values(sets).every(other => other === set || other.userData.size < .04) ? 1 : 0;
      set.userData.size += (want - set.userData.size) * (1 - Math.exp(-dt * 9));
      if (Math.abs(want - set.userData.size) < .004) set.userData.size = want;
      if (set.userData.size !== (name === format ? 1 : 0)) busy = true;
      set.visible = set.userData.size > .02;
      set.scale.setScalar(Math.max(.01, smooth(set.userData.size)));
    }
    const [to, rest] = SPOTS[format], gap = to - walker.position.x, pace = Math.sign(gap) * Math.min(Math.abs(gap), dt * 92);
    walker.position.x += pace;
    stride += Math.abs(pace) / 18;
    const walking = Math.abs(gap) > .5;
    if (walking) busy = true; else stride = 0;
    pose(walking && animate ? (Math.floor(stride) % 2 ? 'walk' : 'stride') : rest, walking && gap < 0);
    walker.position.y = DECK + (walking ? Math.abs(Math.sin(stride * Math.PI)) * 3 : 0);

    places.forEach((place, i) => {
      const glow = i === here ? 1 : i === hover ? .45 : 0;
      place.size += (place.goal - place.size) * ease;
      place.glow += (glow - place.glow) * (1 - Math.exp(-dt * 10));
      if (Math.abs(place.goal - place.size) < .004) place.size = place.goal; else busy = true;
      if (Math.abs(glow - place.glow) < .01) place.glow = glow; else busy = true;
      const size = Math.max(.001, place.size);
      seats.setMatrixAt(i, at.compose(spot.set(place.x, place.y * size + place.glow * 5, place.z), turn.setFromAxisAngle(up, place.a), corner.setScalar(size)));
      seats.setColorAt(i, tint.copy(seatColors[0]).lerp(seatColors[1], place.glow));
    });
    seats.instanceMatrix.needsUpdate = seats.instanceColor.needsUpdate = true;

    const half = Math.tan(camera.fov * Math.PI / 360), far = Math.max(VIEW / 2 / half, 186 / (half * aspect)), yaw = state.x * .09, pitch = .1 + state.y * .035;
    camera.aspect = aspect;
    camera.position.set(Math.sin(yaw) * far, 157 + Math.sin(pitch) * far, Math.cos(yaw) * Math.cos(pitch) * far);
    camera.lookAt(0, 157, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return busy;
  }

  function dispose() {
    closed = true;
    for (const { map } of photos.values()) map?.dispose();
    scene.traverse(o => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.alphaMap?.dispose(); m.dispose(); }
      if (o.isInstancedMesh) o.dispose();
    });
    environment.dispose();
    key.shadow.map?.dispose();
    renderer.dispose();
  }

  setTheme(theme);
  const compile = () => renderer.compileAsync(scene, camera);
  return {
    compile, state, show, go, drag, hit, setTheme, resize, render, dispose,
    at: () => now,
    point(index) { const was = hover; hover = index < 0 ? -1 : order[index]; return was !== hover; },
    whenLoaded(fn) { changed = fn; },
  };
}
