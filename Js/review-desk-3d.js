// One day of AI review work as sheets in letter trays. Loaded by review-desk.js.
//
// Each tray holds the same amount of checking time and each sheet is as thick as
// the time it takes, so a full tray is a full hour (or whatever unit fits).
import {
  AmbientLight, BoxGeometry, Color, DirectionalLight, ExtrudeGeometry, Group, InstancedMesh, LatheGeometry, Matrix4,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, Quaternion, SRGBColorSpace, Scene, ShadowMaterial, Shape, TorusGeometry, Vector2,
  Vector3, WebGLRenderer,
} from './vendor/three-0.188.0/three.min.js';
import { drawn, roundedBox, studio } from './studio-3d.js';

const FULL = 56, FLOOR = 13, WIDE = 58, DEEP = 46, PITCH = 76, GAP = 20;
const MOST_SHEETS = 160, MOST_TRAYS = 8;
const FLIGHT = 700, SPREAD = 1000; // Milliseconds in the air, and between the first and last sheet leaving.

const THEMES = {
  light: { desk: '#f3ecdc', inlay: '#c79a45', team: '#0b7466', late: '#c25c37', sheet: '#fffaf0', heavy: '#e6ac3d', laptop: '#1b3f46',
           shadow: '#17383e', wall: .13, key: 2.5, fill: .75, env: .6, exposure: 1.02 },
  dark:  { desk: '#24505a', inlay: '#e0b765', team: '#2f9c8a', late: '#d8734c', sheet: '#f7f0e2', heavy: '#e9b44c', laptop: '#e7ebe4',
           shadow: '#000a0d', wall: .45, key: 2.2, fill: .42, env: .48, exposure: .98 },
};
const smooth = t => t * t * t * (t * (t * 6 - 15) + 10);
// The same small offset for the same sheet every time, so a pile looks handled but never jumps.
const scatter = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) - .5; };

function makeLaptop(shell) {
  const g = new Group();
  const slab = (w, d, h) => new ExtrudeGeometry(roundedBox(w, d, 6), { depth: h, bevelSize: .8, bevelThickness: .8, bevelSegments: 3 });
  const base = new Mesh(slab(92, 60, 2.4), shell);
  base.rotation.x = -Math.PI / 2;
  base.position.y = 1;
  const lid = new Group();
  const back = new Mesh(slab(92, 62, 2), shell);
  // The agent: two eyes and a smile, like the robot on the cover of Agile at Work, Volume 2.
  const face = new Mesh(new PlaneGeometry(85, 55), new MeshBasicMaterial({ toneMapped: false, map: drawn(340, 220, (c, w, h) => {
    const glow = c.createRadialGradient(w / 2, h * .45, 10, w / 2, h / 2, w * .6);
    glow.addColorStop(0, '#13695f'); glow.addColorStop(1, '#0a2f36');
    c.fillStyle = glow; c.fillRect(0, 0, w, h);
    c.fillStyle = c.strokeStyle = '#a6f0df';
    for (const x of [w * .37, w * .63]) { c.beginPath(); c.ellipse(x, h * .42, 15, 21, 0, 0, 7); c.fill(); }
    c.lineWidth = 9; c.lineCap = 'round';
    c.beginPath(); c.arc(w / 2, h * .5, 42, .6, Math.PI - .6); c.stroke();
  }) }));
  face.position.z = 3.1;
  lid.add(back, face);
  for (const o of lid.children) o.position.y = 33;
  lid.position.set(0, 3, -28);
  lid.rotation.x = -.24;
  const keys = new Mesh(new PlaneGeometry(76, 26), new MeshBasicMaterial({ transparent: true, map: drawn(304, 104, c => {
    c.fillStyle = '#0a1f2433';
    for (let y = 0; y < 4; y++) for (let x = 0; x < 12; x++) c.fillRect(x * 25.4 + 2, y * 26 + 2, 21, 21);
  }) }));
  keys.rotation.x = -Math.PI / 2;
  keys.position.set(0, 4.4, -8);
  g.add(base, lid, keys);
  return g;
}

function makeCup(material) {
  const g = new Group();
  const bowl = new Mesh(new LatheGeometry([[0, 0], [9, 0], [11, 2], [13, 20], [13.4, 25], [12.2, 25], [11.6, 20], [10, 4], [0, 3]]
    .map(([x, y]) => new Vector2(x, y)), 36), material);
  const coffee = new Mesh(new LatheGeometry([[0, 20.6], [11.6, 20.6]].map(([x, y]) => new Vector2(x, y)), 32),
    new MeshStandardMaterial({ color: '#4a2a18', roughness: .25, side: 2 }));
  const handle = new Mesh(new TorusGeometry(6.4, 1.7, 10, 24, Math.PI * 1.1), material);
  handle.position.set(12, 13, 0);
  handle.rotation.z = -Math.PI * .55;
  g.add(bowl, coffee, handle);
  return g;
}

function trayGeometry() {
  const a = WIDE / 2, t = 2.6, h = FLOOR + FULL + 5, s = new Shape();
  s.moveTo(-a, 0); s.lineTo(a, 0); s.lineTo(a, h - 1); s.lineTo(a - t, h - 1);
  s.lineTo(a - t, FLOOR); s.lineTo(-a + t, FLOOR); s.lineTo(-a + t, h - 1); s.lineTo(-a, h - 1); s.closePath();
  const geo = new ExtrudeGeometry(s, { depth: DEEP, bevelSize: .9, bevelThickness: .9, bevelSegments: 3 });
  geo.translate(0, .9, -DEEP / 2);
  return geo;
}

export function createDesk(canvas, { theme = 'light', compact = false } = {}) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const environment = scene.environment = studio(renderer);
  const camera = new PerspectiveCamera(15, 1, 100, 9000);
  const ambient = new AmbientLight('#fff8ea');
  const key = new DirectionalLight('#fff3dc');
  key.castShadow = true;
  key.shadow.mapSize.set(compact ? 1024 : 2048, 1024);
  key.shadow.radius = 4;
  key.shadow.bias = -.0005;
  key.shadow.normalBias = .8;
  scene.add(ambient, key, key.target);

  // Phones stack the trays in two rows. Everyone else sees one long desk.
  const perRow = compact ? 4 : MOST_TRAYS, rowGap = 120;
  const depth = compact ? 236 : 100, front = compact ? 94 : 50;
  const lead = compact ? 0 : 128; // Room for the laptop.

  const deskMat = new MeshPhysicalMaterial({ roughness: .55, clearcoat: .2, clearcoatRoughness: .5 });
  const inlayMat = new MeshStandardMaterial({ metalness: .8, roughness: .28 });
  const desk = new Mesh(new BoxGeometry(6000, 400, depth), deskMat);
  desk.position.set(0, -200, front - depth / 2);
  const inlay = new Mesh(new BoxGeometry(6000, 2, 1), inlayMat);
  inlay.position.set(0, -6, front + .3);
  const wall = new Mesh(new PlaneGeometry(6000, 900), new ShadowMaterial());
  wall.position.z = front - depth - 6;
  desk.receiveShadow = wall.receiveShadow = true;
  scene.add(desk, inlay, wall);

  const shell = new MeshPhysicalMaterial({ roughness: .4, clearcoat: .3, clearcoatRoughness: .4 });
  const china = new MeshPhysicalMaterial({ roughness: .35, clearcoat: .5, clearcoatRoughness: .2, color: '#fffaf0' });
  const laptop = makeLaptop(shell), cup = makeCup(china);
  const solid = object => object.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  if (!compact) {
    laptop.position.set(0, 0, 8);
    laptop.rotation.y = .3;
    solid(laptop); solid(cup);
    cup.children[0].receiveShadow = false; // The thin rim would catch its own shadow.
    scene.add(laptop, cup);
  }
  const source = compact ? [-60, 70, -60] : [14, 34, 6];

  const colors = {};
  const shape = trayGeometry(), panel = new BoxGeometry(WIDE - 2, FLOOR + FULL * .8, 2), plaque = new PlaneGeometry(48, 12);
  const trays = Array.from({ length: MOST_TRAYS }, () => {
    const group = new Group();
    const material = new MeshPhysicalMaterial({ roughness: .42, clearcoat: .35, clearcoatRoughness: .3 });
    const body = new Mesh(shape, material), back = new Mesh(panel, material);
    back.position.set(0, (FLOOR + FULL * .8) / 2, -DEEP / 2 + 1);
    const label = new Mesh(plaque, new MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false }));
    label.position.set(0, FLOOR / 2 + .6, DEEP / 2 + 1.4);
    group.add(body, back, label);
    solid(group);
    label.castShadow = label.receiveShadow = false;
    group.visible = false;
    scene.add(group);
    return { group, material, label, text: '', size: 0, goal: 0, late: false, x: 0, tx: 0, z: 0, leaveAt: 0 };
  });

  const lines = drawn(128, 96, (c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#6d7f7c';
    c.fillRect(12, 12, 46, 7);
    c.fillStyle = '#b9c3bf';
    for (const [y, l] of [[30, 100], [42, 92], [54, 98], [66, 60]]) c.fillRect(12, y, l, 4);
  });
  const edge = new MeshStandardMaterial({ roughness: .85 }), page = new MeshStandardMaterial({ roughness: .85, map: lines });
  const block = new BoxGeometry(WIDE - 11, 1, DEEP - 7);
  block.translate(0, .5, 0);
  const pile = new InstancedMesh(block, [edge, edge, page, edge, edge, edge], MOST_SHEETS);
  pile.castShadow = pile.receiveShadow = true;
  pile.frustumCulled = false;
  scene.add(pile);
  // home: the tray and the place in it. from: the same for the last tray, or a fixed point in the air.
  const sheets = Array.from({ length: MOST_SHEETS }, () => ({ alive: false, home: null, from: null, start: 0 }));

  const spot = (at, out) => at.tray ? out.set(at.tray.x + at.x, at.y, at.tray.z + at.z) : out.set(at.x, at.y, at.z);
  const a = new Vector3(), b = new Vector3(), size = new Vector3(), turn = new Quaternion(), up = new Vector3(0, 1, 0);
  const matrix = new Matrix4(), tint = new Color();
  let look = { x: 200, w: 500 }, aim = { x: 200, w: 500 }, last = 0, fresh = true;
  const state = { x: 0, y: 0 };

  function progress(sheet, now) { return Math.min(1, (now - sheet.start) / FLIGHT); }
  function where(sheet, now, out) {
    const t = progress(sheet, now);
    if (t <= 0) return spot(sheet.from, out);
    spot(sheet.home, out);
    if (t >= 1) return out;
    const k = smooth(t);
    out.lerpVectors(spot(sheet.from, a), b.copy(out), k);
    out.y += Math.sin(Math.PI * k) * Math.min(1, a.distanceTo(b) / 90) * 44;
    return out;
  }

  function writeLabel(tray, text) {
    if (tray.text === text) return;
    tray.text = text;
    tray.label.material.map?.dispose();
    tray.label.material.map = drawn(256, 64, (c, w, h) => {
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      let px = 44;
      do c.font = `700 ${px}px Inter, system-ui, sans-serif`; while (c.measureText(text).width > w - 8 && --px > 12);
      c.fillText(text, w / 2, h / 2 + 2);
    });
    tray.label.material.needsUpdate = true;
  }

  // plan comes from review-plan.js, labels has one short text for each tray.
  function show(plan, labels, now, animate = true) {
    const spread = animate ? SPREAD : 0, start = animate ? now : now - FLIGHT * 2;
    trays.forEach((tray, i) => {
      const next = plan.trays[i];
      if (!next) { tray.goal = 0; tray.leaveAt = animate && tray.size ? now + SPREAD : 0; return; }
      const gap = next.late && !plan.trays[i - i % perRow].late ? GAP : 0;
      tray.goal = 1;
      tray.late = next.late;
      tray.tx = lead + (i % perRow) * PITCH + gap;
      tray.z = compact ? (Math.floor(i / perRow) ? 48 : 48 - rowGap) : 14;
      if (!tray.size || !animate) tray.x = tray.tx;
      writeLabel(tray, labels[i]);
    });
    const count = plan.sheets.length;
    sheets.forEach((sheet, i) => {
      const next = plan.sheets[i];
      if (!next) {
        if (!sheet.alive) return;
        where(sheet, now, size);
        sheet.from = { x: size.x, y: size.y, z: size.z, h: sheet.h };
        sheet.home = { x: source[0], y: source[1], z: source[2] };
        sheet.gone = true;
        sheet.start = animate ? now + (i / MOST_SHEETS) * SPREAD * .5 : start;
        return;
      }
      const home = { tray: trays[next.tray], x: scatter(i, 1) * 3.2, y: FLOOR + 1 + next.base * FULL, z: 1.5 + scatter(i, 2) * 2.6 };
      const height = next.height * FULL;
      const was = sheet.home;
      const same = sheet.alive && !sheet.gone && was.tray === home.tray && Math.abs(was.y - home.y) < .01 && Math.abs(sheet.h - height) < .01;
      if (same) { sheet.heavy = next.heavy; return; }
      if (sheet.alive && progress(sheet, now) >= 1) sheet.from = { ...was, h: sheet.h };
      else if (sheet.alive) { where(sheet, now, size); sheet.from = { x: size.x, y: size.y, z: size.z, h: sheet.h }; }
      else sheet.from = { x: source[0], y: source[1], z: source[2], h: 0 };
      Object.assign(sheet, { alive: true, gone: false, home, h: height, heavy: next.heavy, start: start + (i / count) * spread });
    });
    const xs = plan.trays.map((_, i) => trays[i].tx);
    const right = Math.max(...xs) + WIDE / 2 + (compact ? 0 : 52);
    const leftEdge = compact ? -WIDE / 2 : -62;
    if (!compact) cup.userData.x = right - 20;
    aim = { x: (leftEdge + right) / 2, w: Math.max(right - leftEdge, compact ? 300 : 520) };
    if (compact) aim = { x: 1.5 * PITCH + (plan.trays.some(t => t.late) ? GAP / 2 : 0), w: 330 };
    if (fresh || !animate) { look = { ...aim }; cup.position.x = cup.userData.x || 0; }
    cup.position.z = 26;
    fresh = false;
  }

  function setTheme(name) {
    const t = THEMES[name] || THEMES.light;
    deskMat.color.set(t.desk); inlayMat.color.set(t.inlay); shell.color.set(t.laptop);
    for (const k of ['team', 'late', 'sheet', 'heavy']) colors[k] = new Color(t[k]);
    for (const tray of trays) tray.material.color.copy(tray.late ? colors.late : colors.team);
    wall.material.color.set(t.shadow); wall.material.opacity = t.wall;
    key.intensity = t.key; ambient.intensity = t.fill;
    scene.environmentIntensity = t.env; renderer.toneMappingExposure = t.exposure;
  }

  let aspect = 3;
  function resize(width, height, ratio) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    aspect = width / height;
  }

  // Draws one frame and says whether anything is still on its way.
  function render(now, animate = true) {
    const dt = animate ? Math.min(60, Math.max(0, now - last)) / 1000 : 10;
    last = now;
    const ease = 1 - Math.exp(-dt * 7);
    let busy = false;
    for (const tray of trays) {
      const goal = tray.goal || (now < tray.leaveAt ? 1 : 0);
      tray.size += (goal - tray.size) * ease;
      tray.x += (tray.tx - tray.x) * ease;
      if (Math.abs(goal - tray.size) > .002 || Math.abs(tray.tx - tray.x) > .05 || goal !== tray.goal) busy = true;
      else { tray.size = goal; tray.x = tray.tx; }
      tray.group.visible = tray.size > .01;
      tray.group.position.set(tray.x, 0, tray.z);
      tray.group.scale.setScalar(Math.max(.01, tray.size));
      const wanted = tray.late ? colors.late : colors.team;
      if (!tray.material.color.equals(wanted)) {
        tray.material.color.lerp(wanted, animate ? ease : 1);
        const c = tray.material.color;
        if (Math.abs(c.r - wanted.r) + Math.abs(c.g - wanted.g) + Math.abs(c.b - wanted.b) < .004) c.copy(wanted); else busy = true;
      }
    }
    let shown = 0;
    sheets.forEach((sheet, i) => {
      if (!sheet.alive) return;
      const t = progress(sheet, now);
      if (t < 1) busy = true;
      if (sheet.gone && t >= 1) { sheet.alive = false; return; }
      where(sheet, now, size);
      const k = smooth(Math.max(0, t));
      const grown = sheet.gone ? 1 - k : sheet.from.h ? 1 : Math.min(1, Math.max(0, t) * 3);
      if (!grown) return;
      const tall = sheet.gone ? sheet.from.h : (sheet.from.h || sheet.h) * (1 - k) + sheet.h * k;
      const flying = Math.sin(Math.PI * k);
      turn.setFromAxisAngle(up, scatter(i, 3) * .07 + flying * scatter(i, 4) * 1.6);
      matrix.compose(size, turn, b.set(grown, Math.max(.12, tall * .88) * grown, grown));
      pile.setMatrixAt(shown, matrix);
      // Alternate sheets are slightly darker, so the edges stay countable.
      tint.copy(sheet.heavy ? colors.heavy : colors.sheet).multiplyScalar(i % 2 ? .93 : 1);
      pile.setColorAt(shown++, tint);
    });
    pile.count = shown;
    pile.visible = shown > 0;
    pile.instanceMatrix.needsUpdate = true;
    if (pile.instanceColor) pile.instanceColor.needsUpdate = true;

    look.x += (aim.x - look.x) * ease;
    look.w += (aim.w - look.w) * ease;
    if (Math.abs(aim.x - look.x) + Math.abs(aim.w - look.w) > .2) busy = true;
    if (!compact && cup.userData.x) {
      cup.position.x += (cup.userData.x - cup.position.x) * ease;
    }
    const lift = (compact ? .8 : .3) + state.y * .06, half = Math.tan(camera.fov * Math.PI / 360);
    const far = Math.max(look.w / 2 / (half * aspect), (compact ? 128 : 66) / half) + (compact ? 60 : 34);
    const middle = compact ? 24 : look.w / aspect * .26, sway = state.x * .1;
    camera.aspect = aspect;
    camera.position.set(look.x + Math.sin(sway) * far, middle + Math.sin(lift) * far, Math.cos(lift) * Math.cos(sway) * far);
    camera.lookAt(look.x, middle, compact ? -8 : 4);
    camera.updateProjectionMatrix();
    key.target.position.set(look.x, 0, 0);
    key.position.set(look.x - 210 + state.x * 60, 420, 330);
    const reach = look.w / 2 + 60;
    Object.assign(key.shadow.camera, { left: -reach, right: reach, top: 220, bottom: -190, near: 60, far: 1100 });
    key.shadow.camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return busy;
  }

  function dispose() {
    scene.traverse(o => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose(); }
    });
    pile.dispose();
    environment.dispose();
    key.shadow.map?.dispose();
    renderer.dispose();
  }

  setTheme(theme);
  return { state, show, setTheme, resize, render, dispose };
}
