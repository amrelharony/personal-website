// The medals beside the certificates and the tiles beside the skills on the homepage.
// Run in a browser by scripts/bake-art.mjs, which saves them as one picture.
//
// To add one, put a line at the end of the list and use its number, counted from 0,
// as --medal in _index.html. Icons are lines on a 24 by 24 grid.
import {
  AmbientLight, Color, DirectionalLight, ExtrudeGeometry, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping,
  PCFShadowMap, Path, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, Shape, ShapeGeometry, WebGLRenderer,
} from '/Js/vendor/three-0.188.0/three.min.js';
import { drawn, roundedBox, studio } from '/Js/studio-3d.js';

export const GREEN = '#0b6f63', NAVY = '#143f4b', SAGE = '#3b8577', CREAM = '#f3e9d2';
const bank = 'M3.5 9.5 12 4.5l8.5 5zM5 20h14M6.5 12.5v4.5M12 12.5v4.5M17.5 12.5v4.5';
export const MEDALS = [
  // Certificates, in the order of the page.
  ['seal', GREEN, 'M12 4a8 8 0 1 0 .01 0M12 8a4 4 0 1 0 .01 0M12 11.9h.01'],
  ['seal', NAVY, 'M19 10a7.3 7.3 0 0 0-13-2.5M5.5 4v4h4M5 14a7.3 7.3 0 0 0 13 2.5M18.5 20v-4h-4'],
  ['seal', GREEN, 'm12 4 2.5 5.1 5.500.8-4 3.900.95 5.6L12 16.8l-4.95 2.600.95-5.6-4-3.9 5.5-.8z'],
  ['seal', NAVY, 'M7 5.5H5.5V20h13V5.5H17M8.5 4h7v3.5h-7zM8.7 13.5l2.3 2.3 4.3-4.6'],
  ['seal', GREEN, 'm12 3.8 7.5 4v8.4l-7.5 4-7.5-4V7.8zM4.7 8l7.3 4 7.3-4M12 12v8'],
  ['seal', NAVY, 'M5 20h14M7 16.5v-4M12 16.5V8.5M17 16.5V4.5'],
  ['seal', GREEN, 'M4 5h4.5v14H4zM9.75 5h4.5v9h-4.5zM15.5 5H20v11.5h-4.5z'],
  ['seal', NAVY, 'M4 5h11v7.5H9L6 15v-2.5H4zM18 9.5h2V17h-2v2.5L15 17h-4.5'],
  ['seal', GREEN, 'M5 6.5c0-3.3 14-3.3 14 0v11c0 3.3-14 3.3-14 0zM5 6.5c0 3.3 14 3.3 14 0M5 12c0 3.3 14 3.3 14 0'],
  ['seal', NAVY, bank],
  ['seal', GREEN, 'M4 4.5V20h16M7.5 15l3.7-4.5 3 2.7L19.5 7M15.7 7h3.8v3.8'],
  ['seal', NAVY, 'M4 7h8M17 7h3M4 12h2.5M11.5 12H20M4 17h8M17 17h3M14.5 5v4M9 10v4M14.5 15v4'],
  ['shield', NAVY, 'M2.5 9.5 12 5l9.5 4.5L12 14zM6.5 11.7V16c2.7 2.5 8.3 2.5 11 0v-4.3M21 10v5.5'],
  ['shield', GREEN, 'M4 8.5h16V19H4zM9 8.5V5.5h6v3M4 13h16M12 12v2.2'],
  ['shield', NAVY, 'M12 4a8 8 0 1 0 .01 0M4 12h16M12 4c-4.5 4.5-4.5 11.5 0 16M12 4c4.5 4.5 4.5 11.5 0 16'],
  ['coin', SAGE, 'M11 5.5a7.5 7.5 0 1 0 7.5 7.5H11zM14.5 3.7A7 7 0 0 1 20.3 9.5h-5.8z'],
  ['coin', CREAM, 'M8.7 15.5c-4.7-3.7-2.7-11.5 3.3-11.5s8 7.8 3.3 11.5zM9.5 18.3h5M10.5 21h3'],
  ['coin', SAGE, 'M12 4v16M8 20h8M5 7.5 12 6l7 1.5M5 7.5 2.7 13h4.6zM19 7.5 16.7 13h4.6z'],
  ['coin', CREAM, 'M4 4.5h16V18H4zM12 8a3.3 3.3 0 1 0 .01 0M12 5.8V8M12 14.6v1.8M6.5 18v2M17.5 18v2'],
  ['coin', SAGE, 'M3.5 6h17v12.5h-17zM3.5 10.2h17M7 14.8h4'],
  ['coin', CREAM, 'M5.5 18.5C3.5 9.5 9.5 5 19.5 5c.5 10-4.5 15.5-12 12M4.5 20.5c2-5 5-8 9-9.7'],
  ['coin', SAGE, 'M12 3.5a2.8 2.8 0 0 0-2.8 2.8v5a2.8 2.8 0 0 0 5.6 0v-5A2.8 2.8 0 0 0 12 3.5zM6 11.5c0 7.5 12 7.5 12 0M12 17.2v3.3M8.7 20.5h6.6'],
  ['coin', CREAM, 'M5 11v8.5h14V11M3.5 9.5 5.5 5h13l2 4.5c-1 2.5-4 2.5-5 .2-1 2.3-5 2.3-6 0-1 2.3-5 2.3-6-.2zM10 19.5v-5h4v5'],
  ['coin', SAGE, 'M10.5 4a6.5 6.5 0 1 0 .01 0M15.3 15.3 20 20M8 12.5v-2M10.5 12.5V7.8M13 12.5v-3'],
  // Skills.
  ['tile', NAVY, 'M6 21V4M6 5c4-2.5 7.5 2.5 13 0v8.5c-5.5 2.5-9-2.5-13 0'],
  ['tile', GREEN, 'M7 7h10v10H7zM10 4v3M14 4v3M10 17v3M14 17v3M4 10h3M4 14h3M17 10h3M17 14h3M10.5 12h3'],
  ['tile', SAGE, 'M12 12c-2.5-3.5-4-4.5-5.8-4.5a4.5 4.5 0 0 0 0 9c1.8 0 3.3-1 5.8-4.5s4-4.5 5.8-4.5a4.5 4.5 0 0 1 0 9c-1.8 0-3.3-1-5.8-4.5z'],
  ['tile', NAVY, bank],
  ['tile', GREEN, 'M12 3.8a8.2 8.2 0 1 0 .01 0M15.7 8.3l-2.2 5.2-5.2 2.2 2.2-5.2z'],
  ['tile', SAGE, 'm8 7.5-4.5 4.5L8 16.5M16 7.5l4.5 4.5-4.5 4.5M13.7 5l-3.4 14'],
];

const OUT = 100, IN = 82, S = 512;
function outline(kind, r) {
  if (kind === 'tile') return roundedBox(r * 1.8, r * 1.8, r * .42);
  const s = new Shape();
  if (kind === 'shield') {
    s.moveTo(0, r * 1.02); s.bezierCurveTo(r * .3, r * .86, r * .6, r * .8, r * .9, r * .8);
    s.bezierCurveTo(r * .96, -r * .1, r * .66, -r * .72, 0, -r * 1.08);
    s.bezierCurveTo(-r * .66, -r * .72, -r * .96, -r * .1, -r * .9, r * .8);
    s.bezierCurveTo(-r * .6, r * .8, -r * .3, r * .86, 0, r * 1.02);
    return s;
  }
  const waves = kind === 'seal' && r > IN ? 18 : 0;
  for (let i = 0; i <= 288; i++) {
    const a = i / 288 * Math.PI * 2, d = waves ? r * (.965 + .035 * Math.cos(a * waves)) : r * .97;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d);
  }
  return s;
}
// Lines as raised gold on enamel: a colour map, a metal map, and slopes worked out from a height map.
function faceOf(color, icon) {
  const line = new Path2D(icon);
  const ink = (c, style, width) => { c.translate(S / 2, S / 2); c.scale(S / 38, S / 38); c.translate(-12, -12); c.lineCap = c.lineJoin = 'round'; c.lineWidth = width; c.strokeStyle = style; c.stroke(line); c.setTransform(1, 0, 0, 1, 0, 0); };
  const gold = color === CREAM ? '#b98222' : '#f0c766';
  const map = drawn(S, S, c => { c.fillStyle = color; c.fillRect(0, 0, S, S); ink(c, gold, 1.75); });
  const metal = drawn(S, S, c => { c.fillStyle = 'rgb(0,70,0)'; c.fillRect(0, 0, S, S); ink(c, 'rgb(0,78,190)', 1.75); }, false);
  const height = document.createElement('canvas'); height.width = height.height = S;
  const h = height.getContext('2d', { willReadFrequently: true });
  h.fillStyle = '#000'; h.fillRect(0, 0, S, S); h.filter = 'blur(4px)'; ink(h, '#fff', 1.7);
  const from = h.getImageData(0, 0, S, S).data, at = (x, y) => from[(Math.min(S - 1, Math.max(0, y)) * S + Math.min(S - 1, Math.max(0, x))) * 4] / 255;
  const slope = drawn(S, S, c => {
    const image = c.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * 7, dy = (at(x, y + 1) - at(x, y - 1)) * 7, l = Math.hypot(dx, dy, 1), i = (y * S + x) * 4;
      image.data.set([(dx / l * .5 + .5) * 255, (dy / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255, 255], i);
    }
    c.putImageData(image, 0, 0);
  }, false);
  return new MeshPhysicalMaterial({ map, metalnessMap: metal, roughnessMap: metal, metalness: 1, roughness: 1, normalMap: slope, clearcoat: .55, clearcoatRoughness: .12 });
}

export const bake = size => strike(MEDALS, size);

// Draws a list of medals into one picture, `across` in a row.
export function strike(list, size, across = list.length) {
  const canvas = document.createElement('canvas'), big = size * 3;
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(big, big, false); renderer.setClearColor(0, 0);
  renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), camera = new PerspectiveCamera(20, 1, 10, 3000);
  scene.environment = studio(renderer); scene.environmentIntensity = .85;
  camera.position.set(0, 0, 735); camera.lookAt(0, -3, 0);
  const key = new DirectionalLight('#fff3dc', 2.2);
  key.position.set(-190, 330, 420); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 8; key.shadow.bias = -.0008;
  Object.assign(key.shadow.camera, { left: -170, right: 170, top: 170, bottom: -170, near: 100, far: 1100 });
  const back = new Mesh(new PlaneGeometry(600, 600), new ShadowMaterial({ color: new Color('#17383e'), opacity: .26 }));
  back.position.z = -9; back.receiveShadow = true;
  scene.add(new AmbientLight('#fff8ea', .55), key, back);
  const gold = new MeshStandardMaterial({ color: '#dcab55', metalness: .85, roughness: .27 });

  const sheet = document.createElement('canvas');
  sheet.width = size * across; sheet.height = size * Math.ceil(list.length / across);
  const c = sheet.getContext('2d');
  c.imageSmoothingQuality = 'high';
  list.forEach(([kind, color, icon], i) => {
    const rim = outline(kind, OUT), inner = outline(kind, IN), medal = new Group();
    rim.holes.push(new Path(inner.getPoints(40).reverse()));
    const edge = new Mesh(new ExtrudeGeometry(rim, { depth: 14, bevelSize: 3, bevelThickness: 4, bevelSegments: 5, curveSegments: 40 }), gold);
    const plate = new Mesh(new ShapeGeometry(outline(kind, IN + 4), 40), faceOf(color, icon)), uv = plate.geometry.attributes.uv, p = plate.geometry.attributes.position;
    const lift = kind === 'shield' ? 4 : 0;
    for (let n = 0; n < uv.count; n++) uv.setXY(n, p.getX(n) / 200 + .5, (p.getY(n) - lift) / 200 + .5);
    plate.position.z = 8;
    edge.castShadow = edge.receiveShadow = plate.receiveShadow = true;
    medal.add(edge, plate);
    medal.rotation.set(-.1, -.3, 0);
    medal.position.set(-4, 6, 0);
    medal.scale.setScalar(kind === 'shield' ? 1 : 1.04);
    scene.add(medal);
    renderer.render(scene, camera);
    c.drawImage(canvas, 0, 0, big, big, i % across * size, Math.floor(i / across) * size, size, size);
    scene.remove(medal);
  });
  return sheet;
}
