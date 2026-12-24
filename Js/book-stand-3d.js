// The four books on a two-step stand at the top of /books. Loaded by book-stand.js.
import {
  AmbientLight, CylinderGeometry, DirectionalLight, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, Vector3, WebGLRenderer,
} from './vendor/three-0.188.0/three.min.js';
import { makeBook } from './book-3d.js';
import { studio } from './studio-3d.js';

const THEMES = {
  light: { top: '#fdf8ec', gold: '#e0ac45', deep: '#12464e', green: '#1c786c', shadow: '#17383e', ground: .2, key: 2.3, fill: .8, env: .6, exposure: 1.02 },
  dark:  { top: '#e9e2d0', gold: '#e2b550', deep: '#1c5a63', green: '#2c8577', shadow: '#000a0d', ground: .5, key: 2.1, fill: .5, env: .5, exposure: 1 },
};
// Where each book stands, how it is turned and how large it is. y is the height of its step.
const STEP = 50;
const PLACES = {
  'bilingual': { x: -42, y: STEP, z: -22, yaw: .5,  size: 1.08 },
  'human-ai':  { x: 43,  y: STEP, z: -26, yaw: .3,  size: 1.08 },
  'agile-1':   { x: -47, y: 0,    z: 52,  yaw: .36, size: .8 },
  'agile-2':   { x: 46,  y: 0,    z: 46,  yaw: .16, size: .8 },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = t => t * t * (3 - 2 * t);

export async function createStand(canvas, { theme = 'light' } = {}) {
  const ids = Object.keys(PLACES), models = await Promise.all(ids.map(id => makeBook(id, { small: true })));
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), environment = scene.environment = studio(renderer);
  const camera = new PerspectiveCamera(20, 1, 50, 4000);
  const ambient = new AmbientLight('#fff8ea'), key = new DirectionalLight('#fff3dc');
  key.position.set(-150, 330, 300);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 4; key.shadow.bias = -.0005; key.shadow.normalBias = .4;
  Object.assign(key.shadow.camera, { left: -190, right: 190, top: 210, bottom: -170, near: 80, far: 900 });
  const floor = new Mesh(new PlaneGeometry(2000, 2000), new ShadowMaterial());
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -20;
  floor.receiveShadow = true;
  scene.add(ambient, key, key.target, floor);

  const satin = (roughness, clearcoat = .3) => new MeshPhysicalMaterial({ roughness, clearcoat, clearcoatRoughness: .4 });
  const paint = { top: satin(.6, .1), gold: new MeshStandardMaterial({ metalness: .6, roughness: .32 }), deep: satin(.4), green: satin(.4) };
  const drum = (r, h, y, material, z = 0) => {
    const m = new Mesh(new CylinderGeometry(r, r, h, 120), material);
    m.position.set(0, y + h / 2, z); m.castShadow = m.receiveShadow = true;
    scene.add(m);
  };
  drum(116, 14, -20, paint.deep, 10); drum(117.5, 2.6, -6, paint.gold, 10); drum(116.5, 3.4, -3.4, paint.top, 10);
  drum(84, STEP - 6, 0, paint.green, -44); drum(85.5, 2.6, STEP - 6, paint.gold, -44); drum(84.5, 3.4, STEP - 3.4, paint.top, -44);

  const books = models.map((model, i) => {
    const { x, y, z, yaw, size } = PLACES[ids[i]], holder = new Group();
    // Turns around its lower edge, so it leans and lifts like something held.
    model.group.position.y = model.height / 2;
    holder.add(model.group);
    holder.position.set(x, y, z);
    holder.scale.setScalar(size);
    scene.add(holder);
    return { model, holder, x, y, z, yaw, size, up: 0 };
  });

  const state = { x: 0, y: 0 };
  let picked = -1, aspect = 1.3, born = 0, last = 0;

  function setTheme(name) {
    const t = THEMES[name] || THEMES.light;
    for (const k in paint) paint[k].color.set(t[k]);
    floor.material.color.set(t.shadow); floor.material.opacity = t.ground;
    key.intensity = t.key; ambient.intensity = t.fill;
    scene.environmentIntensity = t.env; renderer.toneMappingExposure = t.exposure;
  }
  function resize(width, height, ratio) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    aspect = camera.aspect = width / height;
  }
  const enter = (now, animate) => { born = animate ? now : now - 1e6; };

  const corner = new Vector3();
  function hit(px, py) {
    let best = -1, near = -1e9;
    const x = px * 2 - 1, y = 1 - py * 2;
    books.forEach(({ model, holder, z }, i) => {
      let l = 9, r = -9, b = 9, t = -9;
      for (const u of [-.5, .5]) for (const v of [-.5, .5]) {
        corner.set(u * model.width, v * model.height, model.depth / 2).applyMatrix4(model.group.matrixWorld).project(camera);
        l = Math.min(l, corner.x); r = Math.max(r, corner.x); b = Math.min(b, corner.y); t = Math.max(t, corner.y);
      }
      if (x >= l && x <= r && y >= b && y <= t && z > near) { near = z; best = i; }
    });
    return best;
  }

  function render(now, animate = true) {
    const dt = animate ? clamp(now - last, 0, 60) / 1000 : 10, age = animate ? (now - born) / 1000 : 99;
    last = now;
    let busy = age < 2;
    books.forEach((book, i) => {
      const { holder, x, y, z, yaw } = book, want = i === picked ? 1 : 0;
      book.up += (want - book.up) * (1 - Math.exp(-dt * 9));
      if (Math.abs(want - book.up) > .003) busy = true; else book.up = want;
      // Each book swings round from its spine and settles on the stand.
      const t = clamp((age - .1 - i * .16) / .9, 0, 1), come = 1 - Math.pow(1 - t, 3), u = book.up;
      holder.visible = t > 0;
      holder.position.set(x, y + (1 - come) * 70 + Math.sin(t * Math.PI) * 6 + u * 9, z + u * 13);
      holder.rotation.set(-.07 - u * .03, yaw * (1 - u * .4) + (1 - smooth(t)) * 2.4 + u * .1, 0);
      holder.scale.setScalar(book.size * (1 + u * .05));
    });
    const half = Math.tan(camera.fov * Math.PI / 360), across = Math.max(262, 230 * aspect), distance = across / 2 / (half * aspect);
    const yaw = state.x * .3, pitch = .19 + state.y * .09;
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * distance, 52 + Math.sin(pitch) * distance, Math.cos(yaw) * Math.cos(pitch) * distance);
    camera.lookAt(0, 52, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return busy;
  }
  function dispose() {
    for (const { model } of books) model.dispose();
    scene.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose(); } });
    environment.dispose();
    key.shadow.map?.dispose();
    renderer.dispose();
  }
  setTheme(theme);
  const compile = () => renderer.compileAsync(scene, camera);
  return {
    compile, state, enter, setTheme, resize, render, dispose,
    // The name of the book at a place in the view, or undefined.
    hit: (x, y) => ids[hit(x, y)],
    point(id) { const was = picked; picked = ids.indexOf(id); return was !== picked; },
  };
}
