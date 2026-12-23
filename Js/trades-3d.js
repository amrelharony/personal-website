// Three piles of coins on a tray: how much bitcoin, ether and solana changed hands in the last minute. Loaded by trades.js.
import {
  AmbientLight, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, ShadowMaterial, TorusGeometry, Vector3, WebGLRenderer,
} from './vendor/three-0.188.0/three.min.js';
import { drawn, roundedBox, studio } from './studio-3d.js';

export const MOST = 49;             // Coins in a full pile: seven columns of seven.
const SPREAD = 122, COIN = 14, THICK = 6.4, GAP = 29.4;
const THEMES = {
  light: { tray: '#12464e', well: '#f6efdd', gold: '#e0ac45', shadow: '#17383e', ground: .22, key: 2.4, fill: .75, env: .6, exposure: 1.02 },
  dark:  { tray: '#1b5f66', well: '#cfe0d6', gold: '#e2b550', shadow: '#000a0d', ground: .5, key: 2.1, fill: .55, env: .52, exposure: 1 },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// The signs on the coins, on a field of 100 by 100 around the middle.
const SIGNS = [
  c => { c.font = '700 66px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('B', 2, 4); for (const x of [-9, 5]) { c.fillRect(x, -32, 6, 12); c.fillRect(x, 22, 6, 12); } },
  c => { for (const [top, low] of [[-34, 2], [10, 34]]) { c.beginPath(); c.moveTo(0, top); c.lineTo(21, top < 0 ? low : 4); c.lineTo(0, top < 0 ? 13 : low); c.lineTo(-21, top < 0 ? low : 4); if (top > 0) c.lineTo(0, top + 6); c.closePath(); c.fill(); } },
  c => { for (const [y, way] of [[-22, 1], [-6, -1], [10, 1]]) { c.beginPath(); c.moveTo(-24 + way * 5, y); c.lineTo(24 + way * 5, y); c.lineTo(24 - way * 5, y + 11); c.lineTo(-24 - way * 5, y + 11); c.closePath(); c.fill(); } },
];
const KINDS = [['Bitcoin', '#dda53c', '#7a4e0c', .7], ['Ether', '#1f8a78', '#e9f6f0', .25], ['Solana', '#f4ead3', '#12464e', .1]];

export async function createTrades(canvas, { theme = 'light' } = {}) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), environment = scene.environment = studio(renderer), camera = new PerspectiveCamera(22, 1, 50, 4000);
  const ambient = new AmbientLight('#fff8ea'), key = new DirectionalLight('#fff3dc');
  key.position.set(-220, 420, 300);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 5; key.shadow.bias = -.0005; key.shadow.normalBias = .6;
  Object.assign(key.shadow.camera, { left: -260, right: 260, top: 200, bottom: -200, near: 100, far: 1000 });
  const floor = new Mesh(new PlaneGeometry(3000, 3000), new ShadowMaterial());
  floor.rotation.x = -Math.PI / 2; floor.position.y = -22; floor.receiveShadow = true;
  scene.add(ambient, key, floor);

  const satin = (roughness, clearcoat) => new MeshPhysicalMaterial({ roughness, clearcoat, clearcoatRoughness: .3 });
  const paint = { tray: satin(.4, .6), well: satin(.7, .1), gold: new MeshStandardMaterial({ metalness: .72, roughness: .3 }) };
  const solid = (geometry, material, x = 0, y = 0, z = 0) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
  const slab = (w, d, h, r, y, material) => { const m = solid(new ExtrudeGeometry(roundedBox(w, d, r), { depth: h, bevelSize: 1.6, bevelThickness: 1.6, bevelSegments: 4, curveSegments: 24 }), material, 0, y, 0); m.rotation.x = -Math.PI / 2; return m; };
  const tray = new Group();
  tray.add(slab(386, 138, 13, 40, -20, paint.tray), slab(388, 140, 1.2, 41, -15, paint.gold));
  scene.add(tray);

  const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), size = new Vector3(), up = new Vector3(0, 1, 0);
  const COLUMNS = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [Math.cos(i * Math.PI / 3 + .52), Math.sin(i * Math.PI / 3 + .52)])];
  const piles = KINDS.map(([name, metal, ink, shine], k) => {
    const x = (k - 1) * SPREAD;
    tray.add(solid(new CylinderGeometry(51, 51, 1.6, 96), paint.well, x, -4.6, -5), solid(new TorusGeometry(51.5, 1.7, 14, 96).rotateX(Math.PI / 2), paint.gold, x, -3.8, -5));
    const plate = slab(66, 14, .4, 7, -4.6, paint.gold), words = new Mesh(new PlaneGeometry(66, 14).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: drawn(528, 112, c => { c.fillStyle = '#3a2705'; c.font = '700 66px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, 264, 60); }), transparent: true, roughness: .6 }));
    plate.position.x = x; plate.position.z = 58;
    words.position.set(x, -2.2, 58);
    tray.add(plate, words);
    const face = drawn(256, 256, c => {
      c.fillStyle = metal; c.fillRect(0, 0, 256, 256);
      c.strokeStyle = c.fillStyle = ink; c.lineWidth = 6; c.globalAlpha = .55; c.beginPath(); c.arc(128, 128, 104, 0, 7); c.stroke();
      c.globalAlpha = 1; c.translate(128, 128); c.scale(1.75, 1.75); SIGNS[k](c);
    });
    const metalness = shine, roughness = .34, side = new MeshStandardMaterial({ color: metal, metalness, roughness }), top = new MeshStandardMaterial({ map: face, metalness: shine * .6, roughness: .4 });
    const mesh = new InstancedMesh(new CylinderGeometry(COIN, COIN, THICK - .5, 48), [side, top, side], MOST);
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    scene.add(mesh);
    const coins = Array.from({ length: MOST }, (_, i) => {
      const [cx, cz] = COLUMNS[i % 7], jitter = n => (Math.sin((i + 1) * 12.99 + n * 78.23 + k * 37.7) * 43758.5) % 1;
      return { x: x + cx * GAP + jitter(1) * .9, z: -5 + cz * GAP + jitter(2) * .9, rest: -3.8 + THICK / 2 + Math.floor(i / 7) * THICK, turn: jitter(3) * .5 - Math.PI / 2, y: 0, speed: 0, grow: 0, in: false, wait: 0 };
    });
    return { mesh, coins, goal: 0 };
  });

  const state = { x: 0, y: 0 };
  let aspect = 1.4, last = 0;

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
  // How many coins lie in each pile. New ones fall in one after another, the ones that are too many go from the top.
  function setPiles(counts) {
    counts.forEach((n, k) => {
      const pile = piles[k];
      pile.goal = clamp(Math.round(n), 0, MOST);
      let wait = 0;
      pile.coins.forEach((coin, i) => {
        if (i < pile.goal && !coin.in) Object.assign(coin, { in: true, y: coin.rest + 120, speed: 0, grow: 1, wait: wait++ * 55 });
        else if (i >= pile.goal && coin.in) coin.in = false;
      });
    });
  }
  function render(now, animate = true) {
    const dt = animate ? clamp(now - last, 0, 50) / 1000 : 10;
    last = now;
    let busy = false;
    for (const { mesh, coins } of piles) {
      coins.forEach((coin, i) => {
        if (!animate) { coin.y = coin.rest; coin.grow = coin.in ? 1 : 0; coin.wait = 0; coin.speed = 0; } else if (coin.in) {
          if (coin.wait > 0) { coin.wait -= dt * 1000; busy = true; } else if (coin.y > coin.rest || coin.speed) {
            coin.speed -= 900 * dt; coin.y += coin.speed * dt; busy = true;
            if (coin.y <= coin.rest) { coin.y = coin.rest; coin.speed = coin.speed < -90 ? -coin.speed * .22 : 0; }
          }
        } else if (coin.grow > 0) { coin.grow = Math.max(0, coin.grow - dt * 5); busy = true; }
        const seen = coin.wait > 0 ? 0 : coin.grow;
        mesh.setMatrixAt(i, m.compose(p.set(coin.x, coin.y, coin.z), q.setFromAxisAngle(up, coin.turn), size.setScalar(Math.max(seen, .0001))));
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    const far = Math.max(620, 1130 / aspect);
    camera.position.set(state.x * 70, far * .6 + state.y * 30, far * .8);
    camera.lookAt(0, 10, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return busy;
  }
  setTheme(theme);
  return {
    state, resize, setTheme, render, setPiles, enter() {},
    compile: () => renderer.compileAsync(scene, camera),
    dispose() { scene.traverse(o => { o.geometry?.dispose(); for (const part of [o.material].flat()) part?.dispose?.(); }); environment.dispose(); renderer.dispose(); },
  };
}
