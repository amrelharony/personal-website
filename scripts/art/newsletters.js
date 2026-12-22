// One small still life for each LinkedIn newsletter, standing on a stack of issues.
// scripts/bake-art.mjs saves them side by side as Assets/newsletters.webp.
import {
  AmbientLight, BoxGeometry, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, Shape, SphereGeometry, TorusGeometry, WebGLRenderer,
} from '/Js/vendor/three-0.188.0/three.min.js';
import { drawn, roundedBox, studio } from '/Js/studio-3d.js';

const satin = (color, roughness = .42) => new MeshPhysicalMaterial({ color, roughness, clearcoat: .35, clearcoatRoughness: .4 });
const deep = satin('#12464e'), green = satin('#1c8070'), mint = satin('#7cc9b6'), cream = satin('#fbf4e4', .7), note = satin('#d9693f');
const gold = new MeshStandardMaterial({ color: '#e0ac45', metalness: .75, roughness: .28 });
const mesh = (geometry, material, x = 0, y = 0, z = 0) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); return m; };
const cut = (shape, depth, material, bevel = 1.6) => mesh(new ExtrudeGeometry(shape, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 40 }), material);
const group = (...parts) => { const g = new Group(); g.add(...parts); return g; };

// A compass, for finding the way: Leadership.
function compass() {
  const ring = mesh(new TorusGeometry(46, 6, 20, 80), gold), face = mesh(new CylinderGeometry(44, 44, 7, 80), cream), back = mesh(new CylinderGeometry(47, 47, 6, 80), deep, 0, 0, -6);
  face.rotation.x = back.rotation.x = Math.PI / 2;
  const half = (material, turn) => {
    const s = new Shape();
    s.moveTo(-9, 0); s.lineTo(0, 35); s.lineTo(9, 0); s.closePath();
    const m = cut(s, 3, material, .8);
    m.rotation.z = turn; m.position.z = 5;
    return m;
  };
  const needle = group(half(note, 0), half(deep, Math.PI), mesh(new SphereGeometry(5, 24, 16), gold, 0, 0, 9));
  needle.rotation.z = -.62;
  const marks = [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * Math.PI / 4, m = mesh(new BoxGeometry(i % 2 ? 2 : 3.4, i % 2 ? 5 : 8, 2), i % 2 ? gold : green, Math.sin(a) * 36, Math.cos(a) * 36, 4.4); m.rotation.z = -a; return m; });
  const loop = mesh(new TorusGeometry(9, 3, 14, 40), gold, 0, 61, 0), whole = group(ring, face, back, needle, loop, ...marks);
  whole.position.y = 53;
  whole.rotation.set(-.08, -.34, 0);
  return whole;
}
// A processor on its edge: Tech.
function chip() {
  const board = cut(roundedBox(88, 88, 9), 9, deep), lid = cut(roundedBox(50, 50, 7), 7, green), core = cut(roundedBox(22, 22, 4), 4, gold);
  lid.position.z = 11; core.position.z = 20;
  const pins = [];
  for (let side = 0; side < 4; side++) for (let i = -2; i < 3; i++) {
    const a = side * Math.PI / 2, m = mesh(new BoxGeometry(6, 15, 4), gold, Math.cos(a) * i * 15 - Math.sin(a) * 51, Math.sin(a) * i * 15 + Math.cos(a) * 51, 5);
    m.rotation.z = a;
    pins.push(m);
  }
  const lines = [[-34, 1], [34, 1], [-34, -1], [34, -1]].map(([x, s]) => mesh(new BoxGeometry(13, 2.4, 2), mint, x, s * 14, 11));
  const whole = group(board, lid, core, ...pins, ...lines);
  whole.position.y = 60;
  whole.rotation.set(-.1, -.5, 0);
  return whole;
}
// Columns that grow, with coins in front: Business.
function growth() {
  const bars = [[34, mint], [58, green], [84, deep], [112, gold]].map(([h, material], i) => { const m = cut(roundedBox(20, 20, 4), h - 3, material, 1.4); m.rotation.x = -Math.PI / 2; m.position.set(-46 + i * 29, 1.5, -8); return m; });
  const coins = [0, 1, 2, 3].map(i => mesh(new CylinderGeometry(15, 15, 6, 48), i % 2 ? gold : note, -24 + (i % 2) * 2, 3.4 + i * 6.6, 32));
  const loose = mesh(new CylinderGeometry(15, 15, 6, 48), gold, 22, 15, 34);
  loose.rotation.set(Math.PI / 2 - .2, 0, -.3);
  const whole = group(...bars, ...coins, loose);
  whole.rotation.y = -.42;
  return whole;
}

export function bake(width, height) {
  const canvas = document.createElement('canvas'), renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(width * 2, height * 2, false); renderer.setClearColor(0, 0);
  renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), camera = new PerspectiveCamera(12.2, width / height, 10, 4000);
  scene.environment = studio(renderer); scene.environmentIntensity = .7;
  camera.position.set(0, 330, 960); camera.lookAt(0, 36, 0);
  const key = new DirectionalLight('#fff3dc', 2.5);
  key.position.set(-190, 330, 260); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 7; key.shadow.bias = -.0006; key.shadow.normalBias = .6;
  Object.assign(key.shadow.camera, { left: -200, right: 200, top: 200, bottom: -200, near: 60, far: 900 });
  const floor = new Mesh(new PlaneGeometry(1200, 1200), new ShadowMaterial({ color: '#17383e', opacity: .24 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -26;
  scene.add(new AmbientLight('#fff8ea', .8), key, floor);

  // The issues under each object: printed sheets, a little out of line.
  const page = drawn(512, 384, (c, w, h) => {
    c.fillStyle = '#fbf4e4'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#12464e'; c.fillRect(34, 300, w - 68, 26);
    c.fillStyle = '#12464e55'; for (let y = 344; y < 372; y += 12) c.fillRect(34, y, w - 68, 4);
  });
  const stack = group(...[0, 1, 2, 3].map(i => {
    const m = cut(roundedBox(196, 128, 6), 3.4, [deep, cream, green, cream][i], .8);
    m.rotation.set(-Math.PI / 2, 0, [.05, -.03, .02, -.01][i]); m.position.y = -25 + i * 6;
    return m;
  }));
  const print = new Mesh(new PlaneGeometry(184, 118), new MeshStandardMaterial({ map: page, roughness: .85 }));
  print.rotation.set(-Math.PI / 2, 0, -.01); print.position.y = -1.7;
  stack.add(print);
  scene.add(stack);

  const sheet = document.createElement('canvas');
  sheet.width = width * 3; sheet.height = height;
  const c = sheet.getContext('2d');
  c.imageSmoothingQuality = 'high';
  [compass, chip, growth].forEach((make, i) => {
    const object = make();
    scene.add(object);
    scene.traverse(o => { if (o.isMesh && o !== floor) o.castShadow = o.receiveShadow = true; });
    renderer.render(scene, camera);
    c.drawImage(canvas, 0, 0, width * 2, height * 2, i * width, 0, width, height);
    scene.remove(object);
  });
  return sheet;
}
