// A wall of recommendations: paper notes clipped to gold wires. Loaded by quote-wall.js.
//
// Every note is one instance that reads its words from a shared picture. The chosen note
// leaves the wall and comes forward, drawn again at full size so it is easy to read.
import {
  AmbientLight, BackSide, BoxGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, InstancedBufferAttribute,
  InstancedMesh, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, Quaternion, Scene, TorusGeometry, Vector3, WebGLRenderer,
} from './vendor/three-0.188.0/three.min.js';
import { drawn, studio } from './studio-3d.js';

const CELL = [256, 176], ACROSS = 10;             // One note in the shared picture, and notes in a row of it.
const WIDE = 150, HIGH = WIDE * CELL[1] / CELL[0];
const COLUMN = 170, ROW = 127, RADIUS = 1000, STEP = COLUMN / RADIUS;
const LOOP = 14;                                  // With this many columns the wall goes all the way round.
const DROP = 620;

const THEMES = {
  light: { wall: '#cfe1d8', gold: '#dba93f', note: '#ffffff', shade: .84, key: 2.1, fill: 1.25, env: .5, exposure: 1 },
  dark:  { wall: '#1d454c', gold: '#e2b550', note: '#efe8d8', shade: .6, key: 2, fill: .5, env: .4, exposure: .96 },
};
const TOPICS = { Culture: '#0b7466', Tech: '#12464e', Mentoring: '#d6a43c', Agile: '#4d9a8b', Strategy: '#a5762a', Results: '#8fb9a8' };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = t => t * t * (3 - 2 * t);
const rowsFor = n => n > 40 ? 5 : n > 20 ? 4 : n > 11 ? 3 : 2;

// Draws one note into a box of the size of a cell.
// Small notes get heavier letters, or they fade into the paper.
function note(c, { quote, name, role, topic, color }, small) {
  const [w, h] = CELL, serif = '"Source Serif 4", Georgia, serif', sans = 'Inter, system-ui, sans-serif';
  c.fillStyle = '#fffdf7'; c.fillRect(0, 0, w, h);
  c.fillStyle = color; c.fillRect(0, 0, w, 5);
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#4c656a'; c.font = `600 9.5px ${sans}`; c.fillText(topic, 18, 27);
  c.fillStyle = '#0c2a31';
  let size = 17, lines;
  for (; size > 11; size -= .5) {
    c.font = `${small ? 600 : 400} ${size}px ${serif}`;
    lines = [''];
    for (const word of quote.split(' ')) {
      const longer = (lines.at(-1) + ' ' + word).trim();
      if (c.measureText(longer).width > w - 36) lines.push(word); else lines[lines.length - 1] = longer;
    }
    if (lines.length * size * 1.3 < 84) break;
  }
  lines.forEach((line, i) => c.fillText(line, 18, 36 + size + i * size * 1.3));
  c.fillStyle = '#0c2a31'; c.font = `600 11.5px ${sans}`; c.fillText(name, 18, h - 29, w - 36);
  c.fillStyle = '#4c656a'; c.font = `400 10px ${sans}`; c.fillText(role, 18, h - 15, w - 36);
}

export async function createWall(canvas, { theme = 'light', notes }) {
  notes = notes.map(n => ({ ...n, color: TOPICS[n.topic] || '#0b7466' }));
  // Wait for the site's fonts, but not for long.
  await Promise.race([
    Promise.all(['600 17px "Source Serif 4"', '400 17px "Source Serif 4"', '600 12px Inter', '400 12px Inter'].map(font => document.fonts.load(font))).catch(() => {}),
    new Promise(done => setTimeout(done, 1500)),
  ]);

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const environment = scene.environment = studio(renderer);
  const camera = new PerspectiveCamera(24, 1, 100, 6000);
  const ambient = new AmbientLight('#fffefb'), key = new DirectionalLight('#fffaf0');
  key.position.set(-420, 760, 1500);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 1024);
  key.shadow.radius = 5; key.shadow.bias = -.0006; key.shadow.normalBias = .6;
  Object.assign(key.shadow.camera, { left: -980, right: 980, top: 470, bottom: -470, near: 200, far: 2900 });
  scene.add(ambient, key, key.target);

  const paint = { wall: new MeshStandardMaterial({ roughness: .95, side: BackSide }), gold: new MeshStandardMaterial({ metalness: .55, roughness: .34 }) };
  const wall = new Mesh(new CylinderGeometry(RADIUS + 16, RADIUS + 16, 1600, 96, 1, true, Math.PI - 1.4, 2.8), paint.wall);
  wall.position.z = RADIUS;
  wall.receiveShadow = true;
  scene.add(wall);
  const arc = 2.7, ring = new TorusGeometry(RADIUS - 1, 1.1, 8, 110, arc).rotateZ(-(Math.PI + arc) / 2).rotateX(Math.PI / 2);
  const wires = Array.from({ length: 5 }, () => { const m = new Mesh(ring, paint.gold); m.position.set(0, 1200, RADIUS); m.castShadow = true; scene.add(m); return m; });

  // A sheet that hangs from its top edge and curls a little at the bottom.
  const sheet = new PlaneGeometry(WIDE, HIGH, 6, 8).translate(0, -HIGH / 2, 0), spots = sheet.attributes.position;
  for (let i = 0; i < spots.count; i++) {
    const down = -spots.getY(i) / HIGH, side = spots.getX(i) / WIDE;
    spots.setZ(i, 9 * down * down + 5 * down * down * side * side * 4);
  }
  sheet.computeVertexNormals();
  // Matt, because a reflection would wash out the words.
  const paper = map => new MeshStandardMaterial({ map, roughness: 1, envMapIntensity: .12, side: DoubleSide });

  const down = Math.ceil(notes.length / ACROSS), at = (i, k) => k ? Math.floor(i / ACROSS) : i % ACROSS;
  const print = paper(drawn(ACROSS * CELL[0], down * CELL[1], c => notes.forEach((n, i) => {
    c.save(); c.translate(at(i, 0) * CELL[0], at(i, 1) * CELL[1]);
    c.beginPath(); c.rect(0, 0, ...CELL); c.clip();
    note(c, n, true); c.restore();
  })));
  print.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cell;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = (vMapUv + cell) / vec2(${ACROSS}., ${down}.);`);
    // Read a sharper copy of the picture than usual, for the same reason.
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= texture2D(map, vMapUv, -.9);');
  };
  const cells = new Float32Array(notes.length * 2);
  notes.forEach((_, i) => { cells[i * 2] = at(i, 0); cells[i * 2 + 1] = down - 1 - at(i, 1); });
  const sheets = new InstancedMesh(sheet, print, notes.length);
  sheet.setAttribute('cell', new InstancedBufferAttribute(cells, 2));
  const clips = new InstancedMesh(new BoxGeometry(15, 11, 6), new MeshPhysicalMaterial({ roughness: .4, clearcoat: .4 }), notes.length);
  for (const mesh of [sheets, clips]) { mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); }
  notes.forEach((n, i) => clips.setColorAt(i, new Color(n.color)));

  // Two large notes: one on its way out while the other goes back.
  const large = 1280, scale = large / CELL[0], plain = sheet.clone();
  plain.deleteAttribute('cell');
  const fronts = [0, 1].map(() => {
    const map = drawn(large, CELL[1] * scale, (c, w, h) => { c.fillStyle = '#fffdf7'; c.fillRect(0, 0, w, h); });
    map.anisotropy = 8;
    const mesh = new Mesh(plain, paper(map));
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.visible = false;
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    return { mesh, map, index: -1, lift: 0, goal: 0 };
  });
  function bring(index) {
    const now = fronts.find(f => f.goal);
    if (now?.index === index) return;
    if (now) now.goal = 0;
    if (index < 0) return;
    // Take the same note back if it is still on its way, or else the one closest to the wall.
    const next = fronts.find(f => f.index === index && f !== now) || fronts.find(f => f !== now);
    if (next.index !== index) {
      const c = next.map.image.getContext('2d');
      c.setTransform(scale, 0, 0, scale, 0, 0);
      note(c, notes[index]);
      next.map.needsUpdate = true;
      next.index = index; next.lift = 0;
    }
    next.goal = 1;
  }

  const cards = notes.map((_, i) => ({ column: 0, row: 0, size: 0, goalColumn: 0, goalRow: 0, goalSize: 0, tilt: Math.sin(i * 12.9) * .022, rise: 0 }));
  const state = { x: 0, y: 0 };
  let order = [], rows = 5, columns = 1, now = 0, goal = 0, held = false, chosen = -1, hover = -1;
  let begun = 0, last = 0, aspect = 2.2, look = 0, swing = 0, speed = 0, before = 0, shade = 1, dim = .82;

  const loops = () => columns >= LOOP;
  const wrap = d => loops() ? d - columns * Math.round(d / columns) : d;
  // The furthest the wall may turn: all of a short list stays near the middle.
  const middle = () => (columns - 1) / 2;
  const limit = to => {
    if (loops()) return to;
    const spare = Math.max(0, (columns - Math.max(1, tall() * aspect / COLUMN - .6)) / 2);
    return clamp(to, middle() - spare, middle() + spare);
  };
  const tall = () => Math.max(3.3, rows + .5) * ROW;

  // The notes to show, as places in the full list. They fly from where they are now.
  function show(list) {
    const from = cards.map(card => wrap(card.column - now));
    order = list;
    rows = rowsFor(list.length); columns = Math.ceil(list.length / rows);
    now = goal = loops() ? 0 : middle();
    cards.forEach((card, i) => {
      const place = list.indexOf(i);
      card.goalSize = place < 0 ? 0 : 1;
      if (place < 0) { card.column = from[i] + now; return; }
      card.goalColumn = Math.floor(place / rows); card.goalRow = place % rows - (rows - 1) / 2;
      card.column = card.size > .01 ? from[i] + now : card.goalColumn;
      if (card.size <= .01) card.row = card.goalRow;
      // Go the short way when the wall is round.
      if (loops()) card.column += columns * Math.round((card.goalColumn - card.column) / columns);
    });
    bring(chosen = -1);
  }
  function go(place) {
    held = false;
    chosen = order[place] ?? -1;
    bring(chosen);
    if (chosen < 0) return;
    const to = Math.floor(place / rows);
    goal = loops() ? to + columns * Math.round((now - to) / columns) : limit(to);
    // Skip most of a long trip.
    if (Math.abs(goal - now) > 5) { now = goal - Math.sign(goal - now) * 5; before = now; }
  }
  // Follows a finger. The large note goes back so the wall is free to look at.
  function drag(to) {
    held = true;
    bring(chosen = -1);
    const end = limit(to);
    now = goal = end + (to - end) * .3;
  }
  // The note nearest the middle of the view, by its place in the list.
  function nearest(column = now) {
    let best = 0, near = 1e9;
    order.forEach((i, place) => {
      const d = Math.abs(wrap(cards[i].goalColumn - column)) * 10 + Math.abs(cards[i].goalRow);
      if (d < near) { near = d; best = place; }
    });
    return best;
  }

  function setTheme(name) {
    const t = THEMES[name] || THEMES.light;
    paint.wall.color.set(t.wall); paint.gold.color.set(t.gold);
    print.color.set(t.note);
    for (const front of fronts) front.mesh.material.color.set(name === 'dark' ? '#f7f1e3' : '#ffffff');
    dim = t.shade;
    key.intensity = t.key; ambient.intensity = t.fill;
    scene.environmentIntensity = t.env; renderer.toneMappingExposure = t.exposure;
  }
  function resize(width, height, ratio) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    aspect = width / height;
    look = 0;
  }

  const corner = new Vector3();
  function hit(px, py) {
    const inside = (matrix) => {
      let l = 1e9, r = -1e9, t = 1e9, b = -1e9;
      for (const x of [-WIDE / 2, WIDE / 2]) for (const y of [0, -HIGH]) {
        corner.set(x, y, 0).applyMatrix4(matrix).project(camera);
        const u = corner.x / 2 + .5, v = .5 - corner.y / 2;
        l = Math.min(l, u); r = Math.max(r, u); t = Math.min(t, v); b = Math.max(b, v);
      }
      return px > l && px < r && py > t && py < b;
    };
    const front = fronts.find(f => f.goal && f.lift > .5);
    if (front && inside(front.mesh.matrix)) return { place: order.indexOf(front.index), front: true };
    for (let place = 0; place < order.length; place++) {
      const i = order[place];
      if (cards[i].size < .5 || Math.abs(wrap(cards[i].column - now)) * STEP > 1.2) continue;
      sheets.getMatrixAt(i, pose);
      if (inside(pose)) return { place, front: false };
    }
    return { place: -1, front: false };
  }

  const pose = new Matrix4(), part = new Matrix4(), turn = new Quaternion(), tip = new Quaternion(), roll = new Quaternion();
  const up = new Vector3(0, 1, 0), right = new Vector3(1, 0, 0), out = new Vector3(0, 0, 1), spot = new Vector3(), size = new Vector3(), tint = new Color();
  const away = new Vector3(), away2 = new Quaternion(), full = new Vector3();

  function enter(time, animate) { begun = animate ? time : time - 1e6; }

  // Draws one frame and says whether anything is still moving.
  function render(time, animate = true) {
    const dt = animate ? clamp(time - last, 0, 250) / 1000 : 10;
    last = time;
    const ease = 1 - Math.exp(-dt * 6);
    let busy = false;
    if (!held) { now += (goal - now) * ease; if (Math.abs(goal - now) < .001) now = goal; else busy = true; }
    // The notes swing when the wall turns, and settle like paper on a wire.
    const moved = clamp(now - before, -.5, .5);
    before = now;
    if (animate) for (let left = dt; left > 0; left -= .016) { const s = Math.min(left, .016); speed += (-90 * swing - 5.5 * speed) * s; swing += speed * s; }
    speed = animate ? clamp(speed + moved * 1.5, -2.2, 2.2) : 0;
    if (!animate) swing = 0;
    if (Math.abs(swing) + Math.abs(speed) * .1 > .0015) busy = true; else swing = speed = 0;

    // Camera: fits the rows, and moves in when a topic has few notes.
    const want = tall();
    look ||= want;
    look += (want - look) * ease;
    if (Math.abs(want - look) > .3) busy = true; else look = want;
    const half = Math.tan(camera.fov * Math.PI / 360), far = look / 2 / half, yaw = state.x * .07, pitch = state.y * .045;
    camera.aspect = aspect;
    camera.position.set(Math.sin(yaw) * far, Math.sin(pitch) * far, Math.cos(yaw) * Math.cos(pitch) * far);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();

    const lifted = Math.max(...fronts.map(f => f.lift)), light = 1 - (1 - dim) * smooth(lifted);
    cards.forEach((card, i) => {
      card.column += (card.goalSize ? card.goalColumn - card.column : 0) * ease;
      card.row += (card.goalSize ? card.goalRow - card.row : 0) * ease;
      card.size += (card.goalSize - card.size) * (1 - Math.exp(-dt * 9));
      if (Math.abs(card.goalSize - card.size) < .004) card.size = card.goalSize; else busy = true;
      if (card.goalSize && Math.abs(card.goalColumn - card.column) + Math.abs(card.goalRow - card.row) > .002) busy = true;
      const raise = i === hover && !held ? 1 : 0;
      card.rise += (raise - card.rise) * (1 - Math.exp(-dt * 12));
      if (Math.abs(raise - card.rise) < .01) card.rise = raise; else busy = true;

      const offset = wrap(card.column - now), a = offset * STEP;
      const wait = Math.abs(offset) * 55 + (card.row + 2) * 45, t = clamp((time - begun - wait) / DROP, 0, 1);
      if (t < 1 && Math.abs(offset) < 9) busy = true;
      const land = smooth(clamp(t * 2.2, 0, 1)), swung = animate ? Math.cos(t * 9) * (1 - t) ** 2 * .9 : 0;
      const shown = Math.abs(a) < 1.25 ? card.size * land : 0;
      turn.setFromAxisAngle(up, -a);
      roll.setFromAxisAngle(out, card.tilt + swing * (1 + .35 * Math.sin(i * 7)));
      tip.setFromAxisAngle(right, -swung - card.rise * .1);
      turn.multiply(roll).multiply(tip);
      const r = RADIUS - 6 - card.rise * 26;
      spot.set(Math.sin(a) * r, HIGH / 2 - card.row * ROW, RADIUS - Math.cos(a) * r);
      const front = fronts.find(f => f.index === i && (f.goal || f.lift > 0));
      if (front) {
        // From its place on the wall to the middle of the view, in front of the others.
        front.lift += (front.goal - front.lift) * (1 - Math.exp(-dt * 6.5));
        if (Math.abs(front.goal - front.lift) < .002) front.lift = front.goal; else busy = true;
        const u = smooth(front.lift), near = far * .3, tallest = look * .7;
        const grow = Math.min(tallest * .68 / HIGH, tallest * aspect * .9 / WIDE);
        full.set(0, HIGH * grow / 2, near);
        away.copy(spot).lerp(full, u);
        away.y += Math.sin(u * Math.PI) * 24;
        away2.copy(turn).slerp(tip.setFromAxisAngle(up, state.x * .1), u);
        front.mesh.matrix.compose(away, away2, size.setScalar(Math.max(.001, shown * (1 + (grow - 1) * u))));
        front.mesh.visible = shown > .01;
        front.mesh.receiveShadow = u < .5;
      }
      const flat = front ? 0 : shown;
      sheets.setMatrixAt(i, pose.compose(spot, turn, size.setScalar(Math.max(.0001, flat))));
      sheets.setColorAt(i, tint.setScalar(light + card.rise * (1 - light)));
      clips.setMatrixAt(i, part.compose(away.set(spot.x, spot.y + 1, spot.z), roll.setFromAxisAngle(up, -a), size.setScalar(Math.max(.0001, shown))));
    });
    for (const front of fronts) if (!front.goal && !front.lift) front.mesh.visible = false;
    sheets.instanceMatrix.needsUpdate = clips.instanceMatrix.needsUpdate = sheets.instanceColor.needsUpdate = true;
    wires.forEach((wire, i) => {
      const y = i < rows ? HIGH / 2 + 3 + ((rows - 1) / 2 - i) * ROW : 420 + i * 60;
      wire.position.y += (y - wire.position.y) * ease;
      if (Math.abs(y - wire.position.y) > .2) busy = true; else wire.position.y = y;
    });
    renderer.render(scene, camera);
    return busy;
  }

  function dispose() {
    scene.traverse(o => {
      o.geometry?.dispose();
      if (o.material) { o.material.map?.dispose(); o.material.dispose(); }
      if (o.isInstancedMesh) o.dispose();
    });
    environment.dispose();
    key.shadow.map?.dispose();
    renderer.dispose();
  }

  setTheme(theme);
  const compile = () => renderer.compileAsync(scene, camera);
  return {
    compile, state, show, go, drag, hit, nearest, enter, setTheme, resize, render, dispose,
    at: () => now,
    // How many columns a drag across the whole height of the view covers.
    reach: () => tall() / COLUMN,
    point(place) { const was = hover; hover = place < 0 ? -1 : order[place]; return was !== hover; },
  };
}
