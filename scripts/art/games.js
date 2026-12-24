// The covers of the five games in the arcade, side by side, in the order of GAME_ORDER in Js/arcade.js.
// scripts/bake-art.mjs saves them as Assets/games.webp.
import {
  AmbientLight, BoxGeometry, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, Shape, SphereGeometry, TorusGeometry, WebGLRenderer,
} from '/Js/vendor/three-0.188.0/three.min.js';
import { drawn, roundedBox, studio } from '/Js/studio-3d.js';

const satin = (color, roughness = .42) => new MeshPhysicalMaterial({ color, roughness, clearcoat: .35, clearcoatRoughness: .4 });
const deep = satin('#12464e'), green = satin('#1c8070'), mint = satin('#7cc9b6'), cream = satin('#fbf4e4', .7), rust = satin('#d9693f');
const gold = new MeshStandardMaterial({ color: '#e0ac45', metalness: .75, roughness: .28 });
const mesh = (geometry, material, x = 0, y = 0, z = 0) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); return m; };
const cut = (shape, depth, material, bevel = 1.6) => mesh(new ExtrudeGeometry(shape, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 40 }), material);
const block = (w, h, d, material, x, y, z = 0) => cut(roundedBox(w - 3, h - 3, 3), d - 3, material).translateX(x).translateY(y).translateZ(z - d / 2 + 1.5);
const group = (...parts) => { const g = new Group(); g.add(...parts); return g; };
const coin = (x, y, z, material = gold, r = 15) => mesh(new CylinderGeometry(r, r, 6, 48), material, x, y, z);

// Blocks that pack into a wall while the next piece comes down.
function stacker() {
  const S = 23, at = (material, ...cells) => cells.map(([x, y]) => block(S, S, S, material, (x - 2.5) * S, (y + .5) * S));
  const piece = group(...at(gold, [2, 0], [3, 0], [4, 0], [3, -1]));
  piece.position.set(4, 96, 0); piece.rotation.z = .16;
  const whole = group(...at(deep, [0, 0], [1, 0], [0, 1], [1, 1]), ...at(green, [2, 0], [3, 0], [4, 0], [2, 1]), ...at(mint, [5, 0], [5, 1], [5, 2], [4, 1]), ...at(cream, [0, 2], [1, 2], [2, 2]), piece);
  whole.rotation.y = -.42;
  return whole;
}
// One hub, four places where the data can go.
function router() {
  const hub = group(mesh(new CylinderGeometry(26, 30, 20, 64), deep, 0, 10, 0), mesh(new TorusGeometry(24, 3, 16, 64), gold, 0, 20, 0), mesh(new SphereGeometry(12, 40, 28), gold, 0, 25, 0));
  hub.children[1].rotation.x = Math.PI / 2;
  const roads = [[-1.02, green, 104], [-.2, mint, 118], [.62, rust, 104], [2.75, cream, 86], [3.62, green, 90]].map(([a, material, r], i) => {
    const road = mesh(new BoxGeometry(9, 4, r - 34), cream, 0, 2, (r + 8) / 2), box = block(34, 30, 34, material, 0, 16, r), ball = mesh(new SphereGeometry(6.5, 28, 20), i % 2 ? gold : material, 0, 10.5, 40 + i % 3 * 13);
    const way = group(road, box, ball);
    way.rotation.y = a;
    return way;
  });
  const whole = group(hub, ...roads);
  whole.position.z = -26; whole.rotation.y = .1;
  return whole;
}
// Prices that rise and fall, and what is earned with them.
function trader() {
  const candles = [[18, 34, green], [40, 30, rust], [30, 44, green], [58, 40, green], [74, 32, rust], [70, 62, green]].map(([y, h, material], i) =>
    group(block(17, h, 17, material, -70 + i * 26, y + h / 2, -8), mesh(new CylinderGeometry(1.5, 1.5, h + 30, 12), gold, -70 + i * 26, y + h / 2, -8)));
  const loose = coin(14, 15.5, 44);
  loose.rotation.set(Math.PI / 2 - .2, 0, -.4);
  const whole = group(...candles, ...[0, 1, 2, 3].map(i => coin(-48 + i % 2 * 2, 3 + i * 6.6, 40, i % 2 ? mint : gold)), ...[0, 1].map(i => coin(62, 3 + i * 6.6, 38)), loose);
  whole.rotation.y = -.32;
  return whole;
}
// One idea in two languages.
function bilingual() {
  const bubble = (w, h, side, material, letter, ink, font) => {
    const s = new Shape(), r = 17, x = w / 2, y = h / 2;
    s.moveTo(-x + r, -y); s.lineTo(side * x * .5 - 10, -y); s.lineTo(side * x * .72, -y - 19); s.lineTo(side * x * .5 + 10, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
    const face = mesh(new PlaneGeometry(h, h), new MeshStandardMaterial({ map: drawn(512, 512, c => { c.fillStyle = ink; c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(letter, 256, letter === 'A' ? 276 : 232); }), transparent: true, roughness: .6 }), 0, 0, 18);
    const whole = group(cut(s, 13, material, 2.2), face);
    whole.position.y = y + 19;
    return whole;
  };
  const a = bubble(96, 78, -1, cream, 'A', '#12464e', '700 330px Georgia, "Liberation Serif", serif'), b = bubble(104, 84, 1, green, 'ع', '#fbf4e4', '700 330px "Noto Sans Arabic", "Noto Naskh Arabic", "DejaVu Sans", sans-serif');
  a.position.x = -47; a.position.z = 24; a.rotation.y = .22;
  b.position.x = 50; b.position.z = -22; b.position.y += 16; b.rotation.y = -.26;
  return group(a, b, coin(8, 3, 66, gold, 11), coin(20, 3, 52, mint, 11));
}
// A shield, and all that wants to get past it.
function defender() {
  const outline = r => { const s = new Shape(); s.moveTo(0, r * 1.02); s.bezierCurveTo(r * .3, r * .86, r * .6, r * .8, r * .9, r * .8); s.bezierCurveTo(r * .96, -r * .1, r * .66, -r * .72, 0, -r * 1.08); s.bezierCurveTo(-r * .66, -r * .72, -r * .96, -r * .1, -r * .9, r * .8); s.bezierCurveTo(-r * .6, r * .8, -r * .3, r * .86, 0, r * 1.02); return s; };
  const tick = new Shape(); tick.moveTo(-20, 2); tick.lineTo(-13, 9); tick.lineTo(-5, 1); tick.lineTo(15, 21); tick.lineTo(22, 14); tick.lineTo(-5, -13); tick.closePath();
  const plate = cut(outline(43), 7, green), mark = cut(tick, 4, cream, 1);
  plate.position.z = 9; mark.position.z = 18;
  const shield = group(cut(outline(53), 9, gold), plate, mark);
  shield.position.set(-6, 60, 14); shield.rotation.set(-.08, -.3, 0);
  const bug = (x, y, z, r, material) => {
    const body = mesh(new SphereGeometry(r, 36, 26), material, 0, 0, 0), g = group(body);
    for (let i = 0; i < 14; i++) { const v = Math.acos(1 - 2 * (i + .5) / 14), a = i * 2.4, spike = mesh(new CylinderGeometry(r * .06, r * .17, r * .5, 12), material); spike.position.setFromSphericalCoords(r * 1.12, v, a); spike.quaternion.setFromUnitVectors(spike.position.clone().set(0, 1, 0), spike.position.clone().normalize()); g.add(spike); }
    g.position.set(x, y, z); g.rotation.set(.3, .4, .2);
    return g;
  };
  return group(shield, bug(-84, 88, -10, 15, rust), bug(74, 101, -6, 13, rust), bug(86, 40, 22, 17, deep), bug(-78, 24, 30, 11, deep));
}

const GROUND = [['#e6efe6', '#c9ddd2'], ['#f7efdc', '#e7d8b4'], ['#1d5058', '#0f343c'], ['#dcebe5', '#b7d5cb'], ['#f6ead0', '#e6cf9c']];
export function bake(width, height) {
  const canvas = document.createElement('canvas'), renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(width * 2, height * 2, false); renderer.setClearColor(0, 0);
  renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), camera = new PerspectiveCamera(10.4, width / height, 10, 4000);
  scene.environment = studio(renderer); scene.environmentIntensity = .7;
  camera.position.set(0, 330, 960); camera.lookAt(0, 57, 0);
  const key = new DirectionalLight('#fff3dc', 2.5);
  key.position.set(-190, 330, 260); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 7; key.shadow.bias = -.0006; key.shadow.normalBias = .6;
  Object.assign(key.shadow.camera, { left: -240, right: 240, top: 240, bottom: -240, near: 60, far: 900 });
  const floor = new Mesh(new PlaneGeometry(1200, 1200), new ShadowMaterial({ color: '#0b2b31', opacity: .3 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  scene.add(new AmbientLight('#fff8ea', .55), key, floor);
  const sheet = document.createElement('canvas'), c = sheet.getContext('2d');
  sheet.width = width * GROUND.length; sheet.height = height;
  c.imageSmoothingQuality = 'high';
  [stacker, router, trader, bilingual, defender].forEach((make, i) => {
    const still = make();
    still.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    scene.add(still);
    renderer.render(scene, camera);
    const light = c.createLinearGradient(0, 0, 0, height);
    GROUND[i].forEach((color, n) => light.addColorStop(n, color));
    c.fillStyle = light; c.fillRect(i * width, 0, width, height);
    c.drawImage(canvas, 0, 0, width * 2, height * 2, i * width, 0, width, height);
    scene.remove(still);
  });
  return sheet;
}
