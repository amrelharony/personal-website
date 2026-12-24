// A desk globe with the visits of the site: every place has a pin, and a line that lands in Cairo. Loaded by globe.js.
import {
  AmbientLight, BufferAttribute, BufferGeometry, CylinderGeometry, DirectionalLight, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, ShadowMaterial,
  SphereGeometry, TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from './vendor/three-0.188.0/three.min.js';
import { eachLandDot } from './land-dots.js';
import { studio } from './studio-3d.js';

export const CAIRO = { lat: 30.0444, lng: 31.2357 };
const R = 100, RING = 121, LEAN = -.38, FLIGHT = 1900, STAY = 1500, POINTS = 48, SIDES = 7;
const THEMES = {
  light: { sea: '#f6efdd', land: '#1c8070', line: '#12464e', gold: '#e0ac45', wood: '#12464e', shadow: '#17383e', ground: .22, key: 2.3, fill: .8, env: .6, exposure: 1.02 },
  dark:  { sea: '#1d525b', land: '#8fd6c5', line: '#f2e8d0', gold: '#e2b550', wood: '#0f353d', shadow: '#000a0d', ground: .5, key: 2.1, fill: .6, env: .55, exposure: 1 },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = t => t * t * (3 - 2 * t);
const rad = Math.PI / 180, UP = new Vector3(0, 1, 0);
const at = (lat, lng, r = R) => new Vector3(Math.cos(lat * rad) * Math.sin(lng * rad) * r, Math.sin(lat * rad) * r, Math.cos(lat * rad) * Math.cos(lng * rad) * r);
// The short way round from one longitude to another, in radians.
const between = (from, to) => { const d = (to - from) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };

// The points of a line that rises from a place and comes down in Cairo.
function path(from) {
  const a = from.clone().normalize(), b = at(CAIRO.lat, CAIRO.lng).normalize(), angle = a.angleTo(b), high = 3 + 15 * Math.min(1, angle / 1.6);
  return Array.from({ length: POINTS + 1 }, (_, i) => {
    const t = i / POINTS, s = Math.sin(angle) || 1;
    const p = a.clone().multiplyScalar(Math.sin((1 - t) * angle) / s).addScaledVector(b, Math.sin(t * angle) / s).normalize();
    return p.multiplyScalar(R + 1 + Math.sin(t * Math.PI) * high);
  });
}
function tube(points, radius) {
  const place = [], normal = [], index = [];
  points.forEach((p, i) => {
    const along = points[Math.min(i + 1, POINTS)].clone().sub(points[Math.max(i - 1, 0)]).normalize(), out = p.clone().normalize(), side = along.clone().cross(out).normalize();
    out.crossVectors(side, along);
    for (let s = 0; s < SIDES; s++) {
      const a = s / SIDES * Math.PI * 2, n = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(out, Math.sin(a));
      normal.push(n.x, n.y, n.z); n.multiplyScalar(radius).add(p); place.push(n.x, n.y, n.z);
      if (i < POINTS) { const k = i * SIDES + s, l = i * SIDES + (s + 1) % SIDES; index.push(k, k + SIDES, l, l, k + SIDES, l + SIDES); }
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(place), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  g.setIndex(index);
  return g;
}

export async function createGlobe(canvas, { theme = 'light', onFlight = () => {} } = {}) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), environment = scene.environment = studio(renderer), camera = new PerspectiveCamera(22, 1, 50, 4000);
  const ambient = new AmbientLight('#fff8ea'), key = new DirectionalLight('#fff3dc');
  key.position.set(-300, 380, 420);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 5; key.shadow.bias = -.0005; key.shadow.normalBias = .8;
  Object.assign(key.shadow.camera, { left: -190, right: 190, top: 190, bottom: -190, near: 100, far: 1100 });
  const floor = new Mesh(new PlaneGeometry(3000, 3000), new ShadowMaterial());
  floor.rotation.x = -Math.PI / 2; floor.position.y = -153; floor.receiveShadow = true;
  scene.add(ambient, key, floor);

  const satin = (roughness, clearcoat) => new MeshPhysicalMaterial({ roughness, clearcoat, clearcoatRoughness: .3 });
  const paint = { sea: satin(.5, .5), land: satin(.55, .2), line: satin(.45, .2), gold: new MeshStandardMaterial({ metalness: .72, roughness: .3 }), wood: satin(.38, .6) };
  const pulse = new MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false });
  const solid = (geometry, material, x = 0, y = 0, z = 0) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };

  // The stand: a gold bow from pole to pole on a turned foot.
  const tilt = new Group(), earth = new Group(), pitch = new Group();
  const bow = solid(new TorusGeometry(RING, 3.4, 18, 120, Math.PI), paint.gold);
  bow.rotation.z = -Math.PI / 2;
  tilt.rotation.z = LEAN;
  tilt.add(bow, ...[1, -1].map(s => solid(new CylinderGeometry(3, 3, RING - R + 3, 24), paint.gold, 0, s * (RING + R) / 2, 0)), ...[1, -1].map(s => solid(new SphereGeometry(6, 32, 20), paint.gold, 0, s * (RING + 2), 0)), pitch);
  const foot = [[0, 0], [56, 0], [58, 3], [57, 7], [44, 11], [22, 14], [11, 20], [8.5, 30], [0, 30]].map(p => new Vector2(...p));
  scene.add(tilt, solid(new LatheGeometry(foot, 96), paint.wood, 0, -152, 0), solid(new TorusGeometry(57, 1.6, 14, 96).rotateX(Math.PI / 2), paint.gold, 0, -147.5, 0));
  pitch.add(earth);
  earth.add(solid(new SphereGeometry(R, 96, 64), paint.sea));

  const dots = [];
  eachLandDot((lat, lng) => dots.push(at(lat, lng, R + .2)));
  const land = new InstancedMesh(new CylinderGeometry(1.15, 1.3, 1.1, 9), paint.land, dots.length), m = new Matrix4(), q = new Quaternion(), one = new Vector3(1, 1, 1);
  dots.forEach((p, i) => land.setMatrixAt(i, m.compose(p, q.setFromUnitVectors(UP, p.clone().normalize()), one)));
  land.receiveShadow = true;
  earth.add(land);

  // A pin stands upright on the ground.
  const upright = (object, lat, lng) => { object.position.copy(at(lat, lng)); object.quaternion.setFromUnitVectors(UP, object.position.clone().normalize()); return object; };
  const home = upright(new Group(), CAIRO.lat, CAIRO.lng), wave = new Mesh(new TorusGeometry(5, .5, 10, 48).rotateX(Math.PI / 2), pulse);
  wave.position.y = 1.8;
  home.add(solid(new CylinderGeometry(.7, .7, 9, 12), paint.gold, 0, 4.5, 0), solid(new SphereGeometry(3.1, 32, 22), paint.gold, 0, 10, 0), solid(new CylinderGeometry(3.2, 3.2, 1.6, 32), paint.gold, 0, .8, 0), wave);
  const bead = solid(new SphereGeometry(3.6, 32, 22), paint.gold);
  bead.visible = false;
  earth.add(home, bead);

  const state = { x: 0, y: 0 };
  let places = [], spin = -CAIRO.lng * rad, goal = spin, nod = .12, nodGoal = .12, aspect = 1, last = 0, born = 0, holdUntil = 0, held = false;
  let flight = null, next = 0, queue = [], landed = -1e9;

  // list: { lat, lng, count, name }, one for each place, the latest first.
  function setPlaces(list) {
    for (const p of places) { earth.remove(p.line, p.pin); p.line.geometry.dispose(); }
    const now = performance.now();
    places = list.map((p, i) => add(p, now + 500 + i * 90));
    queue = places.slice();
    next = now + 1500 + Math.min(places.length, 12) * 90;
  }
  function add(p, start) {
    const points = path(at(p.lat, p.lng)), line = new Mesh(tube(points, .42 + Math.min(.5, p.count * .05)), paint.line), pin = upright(new Group(), p.lat, p.lng), size = 1.4 + Math.min(1.8, Math.sqrt(p.count) * .4);
    pin.add(solid(new SphereGeometry(size, 24, 16), paint.line, 0, size * .8, 0));
    line.castShadow = true;
    line.geometry.setDrawRange(0, 0);
    pin.scale.setScalar(.001);
    earth.add(line, pin);
    return { ...p, points, line, pin, start, drawn: 0 };
  }
  // A visit that arrives while the window is open flies at once.
  function arrive(p) {
    const now = performance.now(), known = places.find(q => Math.abs(q.lat - p.lat) < .6 && Math.abs(q.lng - p.lng) < .6), place = known || add(p, now);
    if (!known) places.unshift(place); else known.count += 1;
    queue.unshift(place);
    next = Math.min(next, now);
  }
  function follow(name) { const now = performance.now(); queue = places.filter(p => p.name === name).concat(queue.filter(p => p.name !== name)); flight = null; next = now; holdUntil = 0; }
  function drag(dx, dy) { held = true; spin = goal = spin + dx * 2.6; nod = nodGoal = clamp(nod + dy * 1.6, -.55, .75); holdUntil = performance.now() + 6000; }
  const release = () => { held = false; };

  function setTheme(name) {
    const t = THEMES[name] || THEMES.light;
    for (const k in paint) paint[k].color.set(t[k]);
    pulse.color.set(t.gold);
    floor.material.color.set(t.shadow); floor.material.opacity = t.ground;
    key.intensity = t.key; ambient.intensity = t.fill;
    scene.environmentIntensity = t.env; renderer.toneMappingExposure = t.exposure;
  }
  function resize(width, height, ratio) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    aspect = camera.aspect = width / height;
  }
  const spot = new Vector3();
  function render(now, animate = true) {
    const dt = animate ? clamp(now - last, 0, 60) / 1000 : 10;
    last = now;
    let busy = held;
    for (const p of places) {
      const t = animate ? clamp((now - p.start) / 900, 0, 1) : 1;
      if (t !== p.drawn) { p.drawn = t; p.line.geometry.setDrawRange(0, Math.round(smooth(t) * POINTS) * SIDES * 6); p.pin.scale.setScalar(Math.max(.001, smooth(Math.min(1, t * 2.5)))); }
      if (t < 1) busy = true;
    }
    if (animate) {
      if (!flight && queue.length && now > next && now > holdUntil) {
        const place = queue.shift();
        flight = { place, start: now + 500 };
        // Turn so that both ends of the line can be seen.
        const from = -place.lng * rad, to = -CAIRO.lng * rad;
        goal = spin + between(spin, from + between(from, to) * .5);
        nodGoal = clamp((place.lat + CAIRO.lat) / 2 * rad * .5, -.2, .5);
        onFlight(place);
      }
      if (flight) {
        const t = clamp((now - flight.start) / FLIGHT, 0, 1), i = smooth(t) * POINTS, a = flight.place.points[Math.floor(i)], b = flight.place.points[Math.min(POINTS, Math.floor(i) + 1)];
        bead.visible = now > flight.start && t < 1;
        bead.position.copy(spot.copy(a).lerp(b, i % 1));
        if (t === 1) { flight = null; next = now + STAY; landed = now; if (!queue.length) { goal = spin + between(spin, -CAIRO.lng * rad); nodGoal = .12; onFlight(null); } }
        busy = true;
      } else if (queue.length) busy = true;
      if (!held) {
        const ease = 1 - Math.exp(-dt * 2.6);
        spin += (goal - spin) * ease; nod += (nodGoal - nod) * ease;
        if (Math.abs(goal - spin) + Math.abs(nodGoal - nod) > .002) busy = true;
      }
    } else { bead.visible = false; spin = goal; nod = nodGoal; }
    const ripple = (now - landed) / 1100;
    wave.visible = animate && ripple < 1;
    if (wave.visible) { wave.scale.setScalar(1 + ripple * 2.2); pulse.opacity = (1 - ripple) * .8; busy = true; }
    const age = animate ? clamp((now - born) / 1500, 0, 1) : 1;
    if (age < 1) busy = true;
    earth.rotation.y = spin - (1 - smooth(age)) * 1.6;
    pitch.rotation.x = nod;
    const far = Math.max(860, 720 / aspect);
    camera.position.set(state.x * 40, 40 + state.y * 24, far);
    camera.lookAt(0, -16, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return busy;
  }
  setTheme(theme);
  return {
    state, resize, setTheme, render, setPlaces, arrive, follow, drag, release,
    enter(now) { born = now; },
    compile: () => renderer.compileAsync(scene, camera),
    dispose() { scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); environment.dispose(); renderer.dispose(); },
  };
}
