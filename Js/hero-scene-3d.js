// The 3D arrangement around Amr's portrait on the homepage, /mentoring and /ar. Loaded by hero-scene.js.
//
// One world unit is one CSS pixel of a 364px portrait, with the origin at its
// centre. The camera uses an off-axis projection, so everything at z = 0 stays
// locked to the real <img> underneath while nearer and farther objects shift.
// The photo itself is never drawn here: an invisible arch hides whatever moves
// behind it. Js/intro-3d.js builds the intro around this same arrangement, so it can end on it.
import {
  AmbientLight, BoxGeometry, CylinderGeometry, DirectionalLight, ExtrudeGeometry,
  Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping,
  PCFShadowMap, Path, PerspectiveCamera, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Scene,
  ShadowMaterial, Shape, ShapeGeometry, SphereGeometry, TextureLoader, TorusGeometry, Vector2, WebGLRenderer,
} from './vendor/three-0.188.0/three.min.js';
import { drawn, roundedBox, studio } from './studio-3d.js';

export const SIZE = 364;
// Room around the portrait, in the same units. Css/editorial.css repeats these as percentages.
export const PAD = { left: 112, right: 64, top: 66, bottom: 74 };
export const VIEW = 1150, EYE = 20;                    // How far away and how high the camera is.
// The spines of the two Bilingual Executive books continue the navy half of their covers.
const NAVY = '#14264a', NAVY2 = '#0c2444';

const THEMES = {
  light: { frame: '#f3ecdc', inlay: '#c79a45', bubble: '#006b61', bubble2: '#fffdf7', glyph: '#fffdf7', glyph2: '#006b61',
           mic: '#17383e', shadow: '#17383e', wall: .15, photo: .24, key: 2.5, fill: .75, env: .62, exposure: 1.02 },
  dark:  { frame: '#24505a', inlay: '#e0b765', bubble: '#80d7c6', bubble2: '#f7f4eb', glyph: '#102329', glyph2: '#0b5a52',
           mic: '#dfe9e6', shadow: '#000a0d', wall: .5, photo: .4, key: 2.3, fill: .4, env: .5, exposure: .98 },
};

export function arch(half, corner, Type = Shape) {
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

function makeBook(cover, w, h, d, spine) {
  const g = new Group();
  const cloth = new MeshStandardMaterial({ color: spine, roughness: .55 });
  const paper = new MeshStandardMaterial({ roughness: .95, map: drawn(8, 64, (c, x, y) => {
    for (let i = 0; i < y; i++) { c.fillStyle = i % 3 ? '#f2ead8' : '#d5cab2'; c.fillRect(0, i, x, 1); }
  }) });
  paper.map.wrapS = paper.map.wrapT = RepeatWrapping;
  paper.map.rotation = Math.PI / 2;
  const front = new MeshPhysicalMaterial({ map: cover, roughness: .5, clearcoat: .18, clearcoatRoughness: .4, envMapIntensity: .6 });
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

// kind: 'books' for the four books, or 'mentoring' for a question, an answer and what comes of it.
// mirror swaps left and right, for a page that reads from the right.
export async function createScene(canvas, { compact = false, theme = 'light', kind = 'books', mirror = false } = {}) {
  const flip = mirror ? -1 : 1, mentoring = kind === 'mentoring';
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
  const [bilingual, agile, humanAi, agile2] = await Promise.all(mentoring ? [] :
    ['cover-bilingual.webp', 'cover-agile.webp', 'cover-human-ai.webp', 'cover-agile-2.webp'].map(load));
  const { careerObjects } = mentoring ? await import('./career-objects-3d.js') : {};

  // A two-step plinth under the arch, open in the middle for the QR button.
  const FLOOR = -190, STEP = 34;
  const stoneMat = new MeshPhysicalMaterial({ roughness: .55, clearcoat: .2, clearcoatRoughness: .5 });
  const slab = (w, h, d, x, y, z) => {
    const geo = new ExtrudeGeometry(roundedBox(w - 4, h - 4, 3), { depth: d - 4, bevelSize: 2, bevelThickness: 2, bevelSegments: 4 });
    const m = new Mesh(geo, stoneMat);
    m.position.set(x * flip, y, z - d / 2 + 2);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  };
  // On a phone the view sways, so the plinth is shorter on the side where the picture ends sooner.
  const plinth = compact ? 440 : 452, middle = compact ? -12 : -6;
  slab(plinth, 20, 104, middle, FLOOR - 10, 42);
  const line = new Mesh(new BoxGeometry(plinth - 6, 2.4, 2), inlayMat);
  line.position.set(middle * flip, FLOOR - 10, 94.4);
  scene.add(line);
  if (!compact || !mentoring) {
    slab(122, STEP, 34, -168, FLOOR + STEP / 2, 26);
    slab(compact ? 88 : 112, STEP + 18, 34, compact ? 160 : 158, FLOOR + STEP / 2 + 9, 26);
  }

  const micMat = new MeshPhysicalMaterial({ roughness: .38, clearcoat: .5, clearcoatRoughness: .3 });
  const bubbleMat = new MeshPhysicalMaterial({ roughness: .36, clearcoat: .5, clearcoatRoughness: .25 });
  const bubbleMat2 = bubbleMat.clone();
  // Each bubble points at him, whichever side it is on.
  const arabic = makeBubble(62, 50, mentoring ? '?' : 'ع', bubbleMat, '#fff', flip);
  const latin = makeBubble(54, 44, mentoring ? '!' : 'A', bubbleMat2, '#fff', mentoring ? -1 : -flip);

  // p: position, r: rotation, away: how far it goes, turns and shrinks while the QR code is showing,
  // float: drift in pixels (0 for books, which stand on the plinth), size: reach of the pointer.
  const items = [];
  const place = (object, [x, ...p], [tilt, turn, roll], [aside, rise, swing, shrink = 0], { float = 0, scale = 1, spin = 0, size = 46 } = {}) => {
    p.unshift(x * flip);
    const r = [tilt, turn * flip, roll * flip];
    object.scale.setScalar(scale);
    object.traverse(o => { if (o.isMesh && !o.userData.flat) o.castShadow = o.receiveShadow = true; });
    scene.add(object);
    items.push({ object, p, r, away: { aside, rise, swing, shrink }, float, spin, size, scale, lift: 0, phase: items.length * 1.9 });
  };
  // A book that shrinks stays on its feet.
  const stand = (book, h, x, z, r, [aside, turn = 0, shrink = 0], base = FLOOR) =>
    place(book, [x, base + h / 2, z], r, [aside, -shrink * h / 2, turn, shrink], { size: h * .5 });
  if (mentoring) {
    const t = THEMES.light, solid = (color, roughness = .5, metalness = 0) => new MeshPhysicalMaterial({ color, roughness, metalness, clearcoat: metalness ? 0 : .25, clearcoatRoughness: .4 });
    const make = careerObjects({ gold: solid(t.inlay, .32, .6), green: solid('#1c8475'), deep: solid('#12464e'), sand: solid('#ead9b4'), paper: solid('#fffaf0', .8), top: solid('#fdf8ec', .6), note: solid('#fdf8ec', .6), glass: solid('#e8f4f0', .1) }, []);
    const show = (name, x, z, r, scale, base = FLOOR) => { const o = make(name); place(o, [x, base, z], r, [0, 0, 0], { scale, size: 40 }); };
    if (compact) {
      show('cap', -150, 52, [0, .3, 0], 1.7); show('coins', 142, 56, [0, -.3, 0], 1.7);
      place(arabic, [-172, 134, 34], [.06, .36, .1], [0, 0, 0], { float: 5, scale: 1.25 });
      place(latin, [180, 104, 30], [.04, -.4, -.08], [0, 0, 0], { float: 6, scale: 1.25 });
    } else {
      show('board', -176, 26, [0, .42, 0], 1.5, FLOOR + STEP); show('cap', -122, 66, [0, .3, 0], 1.6);
      show('rocket', 172, 24, [0, -.3, 0], 1.6, FLOOR + STEP + 18); show('coins', 112, 68, [0, -.25, 0], 1.5);
      place(arabic, [-190, 116, 44], [.06, .4, .08], [0, 0, 0], { float: 6, scale: 1.12 });
      place(latin, [194, 98, 40], [.03, -.4, -.07], [0, 0, 0], { float: 5, scale: 1.12 });
    }
  } else if (compact) {
    // The same objects as below, a little larger, since the whole portrait is only about 110px wide here.
    stand(makeBook(humanAi, 104, 166, 24, NAVY2), 166, -194, 26, [0, .5, 0], [-10], FLOOR + STEP);
    stand(makeBook(bilingual, 104, 166, 26, NAVY), 166, -142, 68, [0, .3, 0], [-60]);
    stand(makeBook(agile2, 116, 116, 14, '#1f3a5f'), 116, 166, 26, [0, -.42, 0], [12, 0, .15], FLOOR + STEP + 18);
    stand(makeBook(agile, 124, 124, 16, '#d9962e'), 124, 128, 68, [0, -.2, 0], [43, -.3, .2]);
    place(arabic, [-172, 146, 36], [.06, .36, .1], [-12, 6, 0], { float: 9, scale: 1.2 });
    place(latin, [-234, 66, 8], [.02, .5, -.07], [-6, 0, 0], { float: 7, scale: 1.08 });
    place(makeCoin(35), [178, 138, 30], [.12, -.5, .12], [8, 6, 0], { float: 10, spin: 1 });
    place(makeMic(micMat), [204, 36, 20], [.14, -.2, -.3], [4, 0, 0], { float: 8, scale: .86 });
  } else {
    stand(makeBook(humanAi, 92, 148, 22, NAVY2), 148, -186, 26, [0, .5, 0], [-10], FLOOR + STEP);
    stand(makeBook(bilingual, 90, 144, 24, NAVY), 144, -134, 68, [0, .3, 0], [-52]);
    stand(makeBook(agile2, 104, 104, 13, '#1f3a5f'), 104, 172, 26, [0, -.42, 0], [16, 0, .15], FLOOR + STEP + 18);
    stand(makeBook(agile, 114, 114, 15, '#d9962e'), 114, 122, 68, [0, -.2, 0], [57, -.3, .2]);
    place(arabic, [-184, 128, 44], [.06, .4, .08], [-22, 8, 0], { float: 6 });
    place(latin, [-224, 74, 8], [.02, .5, -.07], [-6, 0, 0], { float: 5 });
    place(makeCoin(30), [184, 132, 40], [.14, -.45, .1], [5, 4, 0], { float: 7, spin: 1 });
    place(makeMic(micMat), [206, 44, 20], [.14, -.2, -.3], [4, 0, 0], { float: 5, scale: .84 });
  }

  const bounds = { l: -half - (mirror ? PAD.right : PAD.left), r: half + (mirror ? PAD.left : PAD.right), t: half + PAD.top, b: -half - PAD.bottom };
  // lively is for screens without a pointer: the objects keep taking turns to hop, and the books hop higher.
  const state = { x: 0, y: 0, away: 0, px: -999, py: -999, lively: false };
  const FIRST = 3.2, NEXT = .9, HOP = 1.25, ROUND = items.length * NEXT + 2; // Seconds.

  function setTheme(name) {
    const t = THEMES[name] || THEMES.light;
    frameMat.color.set(t.frame); stoneMat.color.set(t.frame); inlayMat.color.set(t.inlay); micMat.color.set(t.mic);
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
    const cx = state.x * 210, cy = state.y * 170 + EYE, near = 300, k = near / VIEW;
    camera.position.set(cx, cy, VIEW);
    camera.projectionMatrix.makePerspective((bounds.l - cx) * k, (bounds.r - cx) * k, (bounds.t - cy) * k, (bounds.b - cy) * k,
      near, 2200, camera.coordinateSystem);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    // The light leans with the view, so highlights and shadows travel across the covers.
    key.position.set(-260 + state.x * 240, 420 + state.y * 90, 620);
    for (const [i, item] of items.entries()) {
      const { object, p, r, away, float, spin, size, scale, phase } = item;
      const a = Math.sin(time * .9 + phase) * energy, b = Math.cos(time * .7 + phase * 1.3) * energy;
      // Objects hop up one after another when the scene opens, and when the pointer is over them.
      let since = Math.min(1, Math.max(0, (time - .25 - i * .13) / .9));
      if (state.lively && time > FIRST) since = Math.min(1, Math.max(0, ((time - FIRST) % ROUND - i * NEXT) / HOP));
      const hop = Math.sin(since * Math.PI), high = state.lively && !float ? 26 : 13;
      const near2 = Math.hypot(state.px - p[0], state.py - p[1]) < size ? 1 : 0;
      item.lift += (near2 - item.lift) * .12;
      const up = Math.max(hop, item.lift) * (1 - state.away);
      const drift = float ? 1 : 0, facing = state.lively ? up : item.lift;
      object.position.set(p[0] + away.aside * state.away, p[1] + a * float + up * high + away.rise * state.away, p[2] + drift * b * 3 + up * 16);
      object.scale.setScalar(scale * (1 - away.shrink * state.away));
      object.rotation.set(r[0] + drift * (b * .05 - state.y * .1),
        r[1] * (1 - facing * .7) + away.swing * state.away + drift * a * .1 + state.x * (float ? .2 : .13) + spin * Math.PI * 2 * (1 - (1 - since) ** 3),
        r[2] + drift * b * .035);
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
  // parts are for the intro. The objects come in the order they were placed: four books, two bubbles, the coin and the microphone.
  return { state, setTheme, resize, render, dispose, parts: { renderer, scene, camera, key, items, hide, photoShade, wall } };
}
