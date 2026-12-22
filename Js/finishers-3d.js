// The interview exercise on /mentoring as people on two long trays: everyone who started an
// application stands on a tray, and those who finished stand on its raised part. The same people
// line up by number or by share. Loaded by finishers.js.
import {
  AmbientLight, BoxGeometry, DirectionalLight, ExtrudeGeometry, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Quaternion, Scene,
  ShadowMaterial, Vector2, Vector3, WebGLRenderer,
} from './vendor/three-0.188.0/three.min.js';
import { drawn, roundedBox, studio } from './studio-3d.js';

const ROWS = 5, PITCH = 17, DEEP = 78, STEP = 20, GAP = 148, EDGE = 7;
const THEMES = {
  light: { tray: '#fdf8ec', gold: '#e0ac45', yes: '#0b8069', no: '#d08f22', stage: '#b9dccf', shadow: '#17383e', ground: .2, key: 2.6, fill: .85, env: .6, exposure: 1.02 },
  dark:  { tray: '#e9e2d0', gold: '#e2b550', yes: '#14816c', no: '#cf8f26', stage: '#a9d3c5', shadow: '#000a0d', ground: .5, key: 2.1, fill: .5, env: .48, exposure: .98 },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = t => t * t * (3 - 2 * t);

// weeks: [{ name, started, finished }, ...], the earliest first.
export function createFinishers(canvas, { theme = 'light', weeks }) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), environment = scene.environment = studio(renderer);
  // From far away with a long lens, so both trays keep the same scale and their lengths compare fairly.
  const camera = new PerspectiveCamera(4, 1, 500, 14000);
  const ambient = new AmbientLight('#fff8ea'), key = new DirectionalLight('#fff3dc');
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 4; key.shadow.bias = -.0005; key.shadow.normalBias = .5;
  Object.assign(key.shadow.camera, { left: -330, right: 330, top: 260, bottom: -260, near: 60, far: 1200 });
  const floor = new Mesh(new PlaneGeometry(4000, 3000), new ShadowMaterial());
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(ambient, key, key.target, floor);

  const satin = (roughness, clearcoat = .3) => new MeshPhysicalMaterial({ roughness, clearcoat, clearcoatRoughness: .4 });
  const paint = { tray: satin(.6, .1), gold: new MeshStandardMaterial({ metalness: .55, roughness: .34 }), yes: satin(.42), no: satin(.42), stage: satin(.5) };
  const text = (words, width, colour, bold = 600) => {
    const m = new Mesh(new PlaneGeometry(width, width / 8), new MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false, map: drawn(1024, 128, (c, w, h) => {
      c.fillStyle = colour; c.textBaseline = 'middle'; c.font = `${bold} 92px Inter, system-ui, sans-serif`;
      c.fillText(words, 4, h / 2 + 4);
    }) }));
    // Taller letters, because the camera sees them at a slant.
    m.geometry.translate(width / 2, 0, 0).scale(1, 1.25, 1);
    return m;
  };
  // A small person: a body that narrows to the neck, and a head.
  const outline = [[0, 0], [5.4, 0], [5.8, .8], [5.6, 3], [4.2, 9], [3, 13], [2.1, 14.2]].map(p => new Vector2(...p));
  for (let i = 1; i <= 9; i++) { const a = -.95 + i / 9 * (Math.PI / 2 + .95); outline.push(new Vector2(Math.max(0, Math.cos(a) * 4.3), 17.6 + Math.sin(a) * 4.3)); }
  const person = new LatheGeometry(outline, 20);

  // A bar that can change its length without stretching its round corners: two ends and a middle.
  function bar(high, deep, material) {
    const side = new ExtrudeGeometry(roundedBox(EDGE * 2, deep, EDGE - 1), { depth: high - 2, bevelSize: 0, bevelThickness: 0, bevelEnabled: false, curveSegments: 8 });
    const ends = [0, 1].map(() => { const m = new Mesh(side, material); m.rotation.x = -Math.PI / 2; return m; });
    const middle = new Mesh(new BoxGeometry(1, high - 2, deep), material);
    middle.position.y = (high - 2) / 2;
    const g = new Group();
    g.add(...ends, middle);
    for (const m of g.children) m.castShadow = m.receiveShadow = true;
    g.userData.length = length => {
      ends[0].position.x = EDGE; ends[1].position.x = length - EDGE;
      middle.position.x = length / 2; middle.scale.x = length - EDGE * 2;
    };
    return g;
  }

  const most = Math.max(...weeks.map(w => w.started)) / ROWS * PITCH;
  const lanes = weeks.map((week, k) => {
    const g = new Group();
    g.position.z = (k - (weeks.length - 1) / 2) * GAP;
    const rim = bar(8, DEEP + 3, paint.gold), tray = bar(10, DEEP, paint.tray), stage = bar(STEP + 2, DEEP - 8, paint.stage);
    tray.position.y = 1; stage.position.y = 9;
    const people = [week.finished, week.started - week.finished].map((n, dropped) => {
      const m = new InstancedMesh(person, dropped ? paint.no : paint.yes, n);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      return m;
    });
    const name = text(week.name, 176, '#123c42'), counts = [`${week.finished}`, `${Math.round(week.finished / week.started * 100)}%`].map(n => text(`${n} finished`, 172, '#0f3d42', 700));
    name.rotation.x = -Math.PI / 2;
    g.add(rim, tray, stage, ...people, name, ...counts);
    scene.add(g);
    return { week, group: g, rim, tray, stage, people, name, counts };
  });

  const state = { x: 0, y: 0 };
  let share = 0, want = 0, last = 0, born = 0, aspect = 1.6, change = 0;
  function setTheme(name) {
    const t = THEMES[name] || THEMES.light;
    for (const k of Object.keys(paint)) paint[k].color.set(t[k]);
    lanes.forEach(({ name: old, week, group }, i) => {
      const next = text(week.name, 176, name === 'dark' ? '#f3ead6' : '#123c42');
      next.rotation.x = -Math.PI / 2;
      old.material.map.dispose(); old.material.dispose(); old.geometry.dispose();
      group.remove(old); group.add(next);
      lanes[i].name = next;
    });
    floor.material.color.set(t.shadow); floor.material.opacity = t.ground;
    key.intensity = t.key; ambient.intensity = t.fill;
    scene.environmentIntensity = t.env; renderer.toneMappingExposure = t.exposure;
  }
  function resize(width, height, ratio) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    aspect = camera.aspect = width / height;
  }
  function enter(now, animate) { born = animate ? now : now - 1e6; }
  // 0 lines everyone up by number, 1 by share of those who started.
  function compare(by, now) { want = by; change = now; }

  const matrix = new Matrix4(), at = new Vector3(), size = new Vector3(), spin = new Quaternion(), up = new Vector3(0, 1, 0);
  function render(now, animate = true) {
    const dt = animate ? clamp(now - last, 0, 100) / 1000 : 10;
    last = now;
    share += (want - share) * (1 - Math.exp(-dt * 5));
    let busy = Math.abs(want - share) > .001;
    if (!busy) share = want;
    const age = animate ? (now - born) / 1000 : 99;
    if (age < 2.6 || now - change < 900) busy = true;
    lanes.forEach(({ week, rim, tray, stage, people, name, counts }, k) => {
      const columns = week.started / ROWS, own = columns * PITCH, whole = own + (most - own) * share, pitch = whole / columns;
      const grown = smooth(clamp(age / .8 - k * .15, 0, 1)), raised = smooth(clamp((age - 1.5) / .7, 0, 1)), cut = week.finished / ROWS * pitch;
      rim.userData.length(EDGE * 2 + (whole - EDGE * 2 + 11) * grown); rim.position.x = -5.5;
      tray.userData.length(EDGE * 2 + (whole - EDGE * 2 + 8) * grown); tray.position.x = -4;
      stage.userData.length(Math.max(EDGE * 2, cut + 1)); stage.position.x = -1;
      stage.position.y = 9 - (STEP + 4) * (1 - raised);
      stage.visible = raised > 0;
      people.forEach((mesh, dropped) => {
        for (let i = 0; i < mesh.count; i++) {
          const n = i + (dropped ? week.finished : 0), column = Math.floor(n / ROWS), row = n % ROWS;
          const arrive = clamp((age - .3 - column * .035 - row * .02) / .45, 0, 1);
          // A small hop on arrival, and again when the line changes.
          const hop = Math.sin(arrive * Math.PI) * 16 + Math.sin(clamp((now - change) / 420 - column * .035, 0, 1) * Math.PI) * 7 * (animate ? 1 : 0);
          at.set((column + .5) * pitch, 10 + (dropped ? 0 : STEP * raised) + hop, (row - (ROWS - 1) / 2) * 13.4);
          size.setScalar(Math.max(.001, smooth(arrive)));
          mesh.setMatrixAt(i, matrix.compose(at, spin.setFromAxisAngle(up, 0), size));
        }
        mesh.instanceMatrix.needsUpdate = true;
      });
      name.position.set(-2, .6, DEEP / 2 + 17);
      name.material.opacity = grown;
      counts.forEach((label, by) => {
        label.position.set(8, 9 + STEP / 2 - .5, (DEEP - 8) / 2 + .5);
        label.material.opacity = raised * smooth(clamp(by ? share * 2 - 1 : 1 - share * 2, 0, 1));
        label.visible = label.material.opacity > .01;
      });
    });
    const half = Math.tan(camera.fov * Math.PI / 360), across = Math.max(most + 58, 262 * aspect), distance = across / 2 / (half * aspect);
    const yaw = state.x * .16, pitch = .86 + state.y * .08, x = most / 2, y = 10;
    camera.position.set(x + Math.sin(yaw) * Math.cos(pitch) * distance, y + Math.sin(pitch) * distance, 8 + Math.cos(yaw) * Math.cos(pitch) * distance);
    camera.lookAt(x, y, 8);
    camera.updateProjectionMatrix();
    key.position.set(x - 200, 520, 300);
    key.target.position.set(x, 0, 0);
    renderer.render(scene, camera);
    return busy;
  }
  function dispose() {
    scene.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); });
    environment.dispose();
    key.shadow.map?.dispose();
    renderer.dispose();
  }
  setTheme(theme);
  const compile = () => renderer.compileAsync(scene, camera);
  return { compile, state, enter, compare, setTheme, resize, render, dispose };
}
