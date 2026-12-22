// The 3D arrangement around the homepage portrait. Loaded by hero-scene.js.
//
// One world unit is one CSS pixel of a 364px portrait, with the origin at its
// centre. The camera uses an off-axis projection, so everything at z = 0 stays
// locked to the real <img> underneath while nearer and farther objects shift.
// The photo itself is never drawn here: an invisible arch hides whatever moves
// behind it.
import {
  AmbientLight, BackSide, BoxGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, ExtrudeGeometry,
  Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping,
  PCFShadowMap, PMREMGenerator, Path, PerspectiveCamera, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Scene,
  ShadowMaterial, Shape, ShapeGeometry, SphereGeometry, TextureLoader, TorusGeometry, Vector2, WebGLRenderer,
} from './vendor/three-0.188.0/three.min.js';

export const SIZE = 364;
// Room around the portrait, in the same units. Css/editorial.css repeats these as percentages.
export const PAD = { left: 112, right: 56, top: 66, bottom: 74 };
const VIEW = 1150;

const THEMES = {
  light: { frame: '#f3ecdc', inlay: '#c79a45', bubble: '#006b61', bubble2: '#fffdf7', glyph: '#fffdf7', glyph2: '#006b61',
           mic: '#17383e', shadow: '#17383e', wall: .15, photo: .24, key: 2.5, fill: .75, env: .62, exposure: 1.02 },
  dark:  { frame: '#24505a', inlay: '#e0b765', bubble: '#80d7c6', bubble2: '#f7f4eb', glyph: '#102329', glyph2: '#0b5a52',
           mic: '#dfe9e6', shadow: '#000a0d', wall: .5, photo: .4, key: 2.3, fill: .4, env: .5, exposure: .98 },
};

function arch(half, corner, Type = Shape) {
  const p = new Type();
  p.moveTo(-half, 0);
  p.lineTo(-half, -half + corner);
  p.quadraticCurveTo(-half, -half, -half + corner, -half);
  p.lineTo(half - corner, -half);
  p.quadraticCurveTo(half, -half, half, -half + corner);
  p.lineTo(half, 0);
  p.absarc(0, 0, half, 0, Math.PI, false);
  return p;
}

function roundedBox(w, h, r) {
  const s = new Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

function drawn(width, height, paint, color = true) {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  paint(c.getContext('2d'), width, height);
  const t = new CanvasTexture(c);
  if (color) t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// A small photo studio to reflect: a warm room with three softboxes.
function studio(renderer) {
  const room = new Scene();
  room.add(new Mesh(new BoxGeometry(20, 20, 20), new MeshBasicMaterial({ color: '#8d9a94', side: BackSide })));
  const box = (x, y, z, w, h, level) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(level, level * .97, level * .9), side: 2 }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  box(-6, 7, 5, 7, 5, 9);
  box(8, 2, 5, 2.5, 9, 5);
  box(0, -8, 4, 12, 3, 1.4);
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(room, .035).texture;
  pmrem.dispose();
  room.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  return env;
}

function makeBook(cover, w, h, d, spine) {
  const g = new Group();
  const cloth = new MeshStandardMaterial({ color: spine, roughness: .55 });
  const paper = new MeshStandardMaterial({ roughness: .95, map: drawn(8, 64, (c, x, y) => {
    for (let i = 0; i < y; i++) { c.fillStyle = i % 3 ? '#f2ead8' : '#d5cab2'; c.fillRect(0, i, x, 1); }
  }) });
  paper.map.wrapS = paper.map.wrapT = RepeatWrapping;
  paper.map.rotation = Math.PI / 2;
  const front = new MeshPhysicalMaterial({ map: cover, roughness: .42, clearcoat: .35, clearcoatRoughness: .3 });
  const board = 2.2;
  const pages = new Mesh(new BoxGeometry(w - 5, h - 6, d - board * 2), paper);
  pages.position.x = -1;
  const boardGeo = new BoxGeometry(w, h, board);
  const face = new Mesh(boardGeo, [cloth, cloth, cloth, cloth, front, cloth]);
  face.position.z = (d - board) / 2;
  const back = new Mesh(boardGeo, cloth);
  back.position.z = -(d - board) / 2;
  const edge = new Mesh(new BoxGeometry(board, h + .5, d + .5), cloth);
  edge.position.x = -w / 2;
  g.add(pages, face, back, edge);
  return g;
}

// Money on one side, code on the other.
function makeCoin(r) {
  const face = glyph => {
    const paint = (bump) => (c, s) => {
      const m = s / 2;
      c.fillStyle = bump ? '#555' : '#e2b352'; c.fillRect(0, 0, s, s);
      c.strokeStyle = bump ? '#fff' : '#f4d589'; c.lineWidth = s * .05;
      c.beginPath(); c.arc(m, m, s * .44, 0, 7); c.stroke();
      c.lineWidth = s * .012;
      for (let i = 0; i < 48; i++) {
        const a = i / 48 * Math.PI * 2;
        c.beginPath(); c.moveTo(m + Math.cos(a) * s * .365, m + Math.sin(a) * s * .365);
        c.lineTo(m + Math.cos(a) * s * .395, m + Math.sin(a) * s * .395); c.stroke();
      }
      c.fillStyle = bump ? '#fff' : '#8d6218';
      c.font = `700 ${s * (glyph.length > 1 ? .34 : .54)}px Georgia, "Times New Roman", serif`;
      c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      const box = c.measureText(glyph);
      c.fillText(glyph, m, m + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2);
    };
    return new MeshStandardMaterial({ map: drawn(256, 256, paint(false)), bumpMap: drawn(256, 256, paint(true), false),
      bumpScale: 3, metalness: .72, roughness: .3 });
  };
  const rim = new MeshStandardMaterial({ color: '#d9a540', metalness: .8, roughness: .32,
    bumpMap: drawn(256, 4, (c, w, h) => { for (let x = 0; x < w; x += 4) { c.fillStyle = x % 8 ? '#fff' : '#333'; c.fillRect(x, 0, 4, h); } }, false), bumpScale: 3 });
  rim.bumpMap.wrapS = RepeatWrapping; rim.bumpMap.repeat.x = 3;
  const coin = new Mesh(new CylinderGeometry(r, r, 8, 64), [rim, face('E£'), face('</>')]);
  coin.rotation.set(Math.PI / 2, Math.PI / 2, 0, 'XYZ');
  const g = new Group();
  g.add(coin);
  return g;
}

function makeMic(body) {
  const g = new Group();
  const mesh = drawn(128, 128, (c, w) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, w); c.fillStyle = '#222';
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) c.fillRect(x * 8 + (y % 2 ? 4 : 0) + 1.5, y * 8 + 1.5, 5, 5);
  }, false);
  mesh.wrapS = mesh.wrapT = RepeatWrapping; mesh.repeat.set(3, 2);
  const head = new Mesh(new SphereGeometry(19, 40, 28), new MeshStandardMaterial({ color: '#c3cbc8', metalness: .85, roughness: .34, bumpMap: mesh, bumpScale: 5 }));
  head.position.y = 40; head.scale.y = 1.08;
  const ring = new Mesh(new TorusGeometry(18.4, 2.6, 14, 48), new MeshStandardMaterial({ color: '#d9a540', metalness: .8, roughness: .28 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 34;
  const handle = new Mesh(new LatheGeometry([[0, -66], [8, -66], [10, -63], [10.5, -40], [13.5, 12], [16.5, 28], [16.5, 33], [0, 33]]
    .map(([x, y]) => new Vector2(x, y)), 40), body);
  g.add(head, ring, handle);
  return g;
}

function makeBubble(w, h, glyph, material, ink, tail) {
  const s = roundedBox(w, h, 15);
  const point = new Shape();
  point.moveTo(tail * w * .1, -h / 2 + 3); point.lineTo(tail * w * .36, -h / 2 - 14); point.lineTo(tail * w * .37, -h / 2 + 3);
  const geo = new ExtrudeGeometry([s, point], { depth: 9, bevelSize: 3, bevelThickness: 3, bevelSegments: 5, curveSegments: 14 });
  const g = new Group();
  g.add(new Mesh(geo, material));
  const text = new Mesh(new PlaneGeometry(h * .92, h * .92), new MeshStandardMaterial({ color: ink, transparent: true, roughness: .6, depthWrite: false,
    map: drawn(192, 192, (c, x) => {
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      c.font = `700 ${x * .68}px "Noto Sans Arabic", Georgia, serif`;
      const m = c.measureText(glyph);
      c.fillText(glyph, x / 2 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, x / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    }) }));
  text.position.z = 12.4;
  text.userData.flat = true;
  g.add(text);
  return g;
}

export async function createScene(canvas, { compact = false, theme = 'light' } = {}) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const environment = studio(renderer);
  scene.environment = environment;
  const camera = new PerspectiveCamera();
  camera.matrixAutoUpdate = true;

  const ambient = new AmbientLight('#fff8ea', 1);
  const key = new DirectionalLight('#fff3dc', 2);
  key.position.set(-260, 420, 620);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(512);
  Object.assign(key.shadow.camera, { left: -330, right: 330, top: 330, bottom: -330, near: 200, far: 1300 });
  key.shadow.radius = 4.5;
  key.shadow.bias = -.0006;
  key.shadow.normalBias = 1.2;
  scene.add(ambient, key);

  const half = SIZE / 2;
  // Hides anything behind the photo. Drawn first, writes depth only.
  const portrait = new ShapeGeometry(arch(half, 15), 48);
  const hide = new Mesh(portrait, new MeshBasicMaterial({ colorWrite: false }));
  hide.renderOrder = -1;
  const photoShade = new Mesh(portrait, new ShadowMaterial());
  photoShade.position.z = .6;
  photoShade.receiveShadow = true;
  const wall = new Mesh(new PlaneGeometry(1400, 1400), new ShadowMaterial());
  wall.position.z = -46;
  wall.receiveShadow = true;
  scene.add(hide, photoShade, wall);

  // The arch: a thick moulding with a brass line set into it.
  const ring = (outer, inner, corner) => {
    const s = arch(outer, corner);
    s.holes.push(arch(inner, 14, Path));
    return s;
  };
  const frameMat = new MeshPhysicalMaterial({ roughness: .5, clearcoat: .22, clearcoatRoughness: .45 });
  const inlayMat = new MeshStandardMaterial({ metalness: .8, roughness: .28 });
  const frame = new Mesh(new ExtrudeGeometry(ring(half + 13, half + 1, 24),
    { depth: 50, bevelSize: 2.5, bevelThickness: 3, bevelSegments: 5, curveSegments: 64 }), frameMat);
  frame.position.z = -44;
  const inlay = new Mesh(new ExtrudeGeometry(ring(half + 8.2, half + 5.4, 19),
    { depth: 3, bevelSize: .6, bevelThickness: .8, bevelSegments: 2, curveSegments: 64 }), inlayMat);
  inlay.position.z = 7;
  scene.add(frame, inlay);

  const load = async file => {
    const t = await new TextureLoader().loadAsync('/Assets/hero/' + file);
    t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
    return t;
  };
  const [bilingual, humanAi, agile] = await Promise.all(
    [load('cover-bilingual.webp'), compact ? null : load('cover-human-ai.webp'), compact ? null : load('cover-agile.webp')]);

  const micMat = new MeshPhysicalMaterial({ roughness: .38, clearcoat: .5, clearcoatRoughness: .3 });
  const bubbleMat = new MeshPhysicalMaterial({ roughness: .36, clearcoat: .5, clearcoatRoughness: .25 });
  const bubbleMat2 = bubbleMat.clone();
  const arabic = makeBubble(62, 50, 'ع', bubbleMat, '#fff', 1);
  const latin = makeBubble(54, 44, 'A', bubbleMat2, '#fff', -1);

  // p: position, r: rotation, away: where it goes while the QR code is showing.
  const items = [];
  const place = (object, p, r, away, float, scale = 1) => {
    object.scale.setScalar(scale);
    object.traverse(o => { if (o.isMesh && !o.userData.flat) o.castShadow = o.receiveShadow = true; });
    scene.add(object);
    items.push({ object, p, r, away, float, phase: items.length * 1.9 });
  };
  if (compact) {
    place(makeBook(bilingual, 100, 160, 22, '#14264a'), [-198, -112, 46], [-.08, .5, .13], [-18, 0, 0], 5);
    place(makeCoin(37), [176, 112, 30], [.12, -.5, .12], [14, 10, 0], 6);
    place(arabic, [-172, 134, 34], [.06, .36, .1], [-12, 6, 0], 5, 1.25);
  } else {
    place(makeBook(humanAi, 80, 128, 19, '#0d7168'), [-236, -76, -8], [-.05, .62, .2], [0, 0, 0], 4);
    place(makeBook(bilingual, 86, 138, 21, '#14264a'), [-184, -128, 62], [-.1, .44, .06], [-34, -4, 0], 5);
    place(makeBook(agile, 92, 92, 11, '#d9962e'), [170, 170, -30], [.08, -.42, -.2], [5, 8, 0], 5);
    place(makeCoin(25), [187, 72, 40], [.14, -.55, .1], [5, 0, 0], 7);
    place(arabic, [-186, 126, 44], [.06, .4, .08], [-22, 8, 0], 6);
    place(latin, [-226, 74, 8], [.02, .5, -.07], [-6, 0, 0], 5);
    place(makeMic(micMat), [186, -62, 34], [.14, -.2, -.26], [5, 0, 0], 5, .92);
  }

  let bounds = { l: -half - PAD.left, r: half + PAD.right, t: half + PAD.top, b: -half - PAD.bottom };
  const state = { x: 0, y: 0, away: 0 };

  function setTheme(name) {
    const t = THEMES[name] || THEMES.light;
    frameMat.color.set(t.frame); inlayMat.color.set(t.inlay); micMat.color.set(t.mic);
    bubbleMat.color.set(t.bubble); bubbleMat2.color.set(t.bubble2);
    arabic.children[1].material.color.set(t.glyph); latin.children[1].material.color.set(t.glyph2);
    wall.material.color.set(t.shadow); wall.material.opacity = t.wall;
    photoShade.material.color.set(t.shadow); photoShade.material.opacity = t.photo;
    key.intensity = t.key; ambient.intensity = t.fill;
    scene.environmentIntensity = t.env; renderer.toneMappingExposure = t.exposure;
  }

  function resize(width, height, ratio) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
  }

  // x and y are where the visitor is looking from, -1 to 1. time drives the drift.
  function render(time = 0, energy = 0) {
    const cx = state.x * 210, cy = state.y * 170 + 20, near = 300, k = near / VIEW;
    camera.position.set(cx, cy, VIEW);
    camera.projectionMatrix.makePerspective((bounds.l - cx) * k, (bounds.r - cx) * k, (bounds.t - cy) * k, (bounds.b - cy) * k,
      near, 2200, camera.coordinateSystem);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    for (const { object, p, r, away, float, phase } of items) {
      const a = Math.sin(time * .9 + phase) * energy, b = Math.cos(time * .7 + phase * 1.3) * energy;
      object.position.set(p[0] + away[0] * state.away, p[1] + a * float + away[1] * state.away, p[2] + b * 3);
      object.rotation.set(r[0] + b * .05 - state.y * .1, r[1] + a * .1 + state.x * .2, r[2] + b * .035);
    }
    renderer.render(scene, camera);
  }

  function dispose() {
    scene.traverse(o => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.bumpMap?.dispose(); m.dispose(); }
    });
    environment.dispose();
    key.shadow.map?.dispose();
    renderer.dispose();
  }

  setTheme(theme);
  return { state, setTheme, resize, render, dispose };
}
