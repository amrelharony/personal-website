// The objects on Amr's career steps. Each one stands for an entry in the career list in
// _index.html, which names it in data-object. Add an object here, then use its name there.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh,
  MeshStandardMaterial, PlaneGeometry, Shape, SphereGeometry, TorusGeometry, Vector2,
} from './vendor/three-0.188.0/three.min.js';
import { drawn, roundedBox } from './studio-3d.js';

// One mesh for each colour, so an object costs a few draws instead of dozens.
function fuse(root) {
  const byMaterial = new Map(), at = new Matrix4();
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isMesh) return;
    const list = byMaterial.get(o.material) || byMaterial.set(o.material, []).get(o.material);
    for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
      at.identity();
      if (o.isInstancedMesh) o.getMatrixAt(i, at);
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      list.push(g.applyMatrix4(at.premultiply(o.matrixWorld)));
    }
    o.geometry.dispose();
  });
  const whole = new Group();
  for (const [material, parts] of byMaterial) {
    const g = new BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const all = new Float32Array(parts.reduce((n, p) => n + p.attributes[name].array.length, 0));
      let n = 0;
      for (const p of parts) { all.set(p.attributes[name].array, n); n += p.attributes[name].array.length; }
      g.setAttribute(name, new BufferAttribute(all, size));
    }
    const m = new Mesh(g, material);
    m.castShadow = m.receiveShadow = !material.transparent;
    whole.add(m);
  }
  return whole;
}

// paint holds the shared materials, covers the two book covers.
export function careerObjects(paint, covers) {
  const mesh = (geometry, material, x = 0, y = 0, z = 0) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); return m; };
  const box = (w, h, d, material, x, y, z) => mesh(new BoxGeometry(w, h, d), material, x, y + h / 2, z);
  const rod = (r, h, material, x, y, z, r2 = r) => mesh(new CylinderGeometry(r2, r, h, 28), material, x, y + h / 2, z);
  const cut = (shape, depth, material, bevel = 1) => mesh(new ExtrudeGeometry(shape, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 18 }), material);
  const group = (...parts) => { const g = new Group(); g.add(...parts); return g; };
  const put = (object, x = 0, y = 0, z = 0) => { object.position.set(x, y, z); return object; };
  const ring = (r, t, material, arc = Math.PI * 2) => mesh(new TorusGeometry(r, t, 10, 40, arc), material);

  function shield() {
    const outline = s => {
      const o = new Shape();
      o.moveTo(0, 29 * s); o.bezierCurveTo(8 * s, 24 * s, 15 * s, 22 * s, 22 * s, 22 * s);
      o.bezierCurveTo(23 * s, 0, 18 * s, -18 * s, 0, -29 * s);
      o.bezierCurveTo(-18 * s, -18 * s, -23 * s, 0, -22 * s, 22 * s);
      o.bezierCurveTo(-15 * s, 22 * s, -8 * s, 24 * s, 0, 29 * s);
      return o;
    };
    const rim = cut(outline(1), 4, paint.gold), face = cut(outline(.84), 5, paint.deep);
    face.position.z = 1.6;
    const lock = new Shape();
    lock.moveTo(-3.2, 2); lock.lineTo(-5, -10); lock.lineTo(5, -10); lock.lineTo(3.2, 2);
    lock.absarc(0, 6, 5.6, -.9, Math.PI + .9, false);
    const hole = cut(lock, 1.6, paint.gold, .4);
    hole.position.z = 7;
    const all = group(rim, face, hole);
    all.position.y = 33; all.rotation.x = -.1;
    return group(all, box(26, 4, 16, paint.deep, 0, 0, 1));
  }

  function bank() {
    const roof = new Shape();
    roof.moveTo(-31, 0); roof.lineTo(31, 0); roof.lineTo(0, 15); roof.closePath();
    const gable = cut(roof, 28, paint.sand, .8);
    gable.position.set(0, 46, -14);
    const g = group(box(62, 4, 38, paint.sand, 0, 0, 0), box(56, 3, 33, paint.sand, 0, 4, 0), box(58, 5, 31, paint.sand, 0, 40, 0), box(42, 33, 18, paint.deep, 0, 7, -5), gable);
    for (const x of [-22, -7.4, 7.4, 22]) g.add(rod(3.6, 33, paint.paper, x, 7, 11, 3));
    g.add(mesh(new CylinderGeometry(4.2, 4.2, 1.6, 24).rotateX(Math.PI / 2), paint.gold, 0, 52, 15.6));
    return g;
  }

  function coins() {
    const stacks = [[-17, 4, 4], [6, -8, 8], [21, 9, 12]], tall = 3.6;
    const pile = new InstancedMesh(new CylinderGeometry(10.5, 10.5, tall - .5, 36), paint.gold, 24), at = new Matrix4();
    let n = 0;
    for (const [x, z, high] of stacks) for (let i = 0; i < high; i++) pile.setMatrixAt(n++, at.makeTranslation(x + Math.sin(i * 7 + x) * .8, i * tall + tall / 2, z + Math.cos(i * 5) * .8));
    return pile;
  }

  const picture = (w, h, draw) => new MeshStandardMaterial({ roughness: .7, map: drawn(w * 6, h * 6, c => { c.scale(6, 6); draw(c); }) });
  function certificate() {
    const page = picture(50, 38, c => {
      c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 50, 38);
      c.strokeStyle = '#0b746655'; c.lineWidth = .5; c.strokeRect(2.5, 2.5, 45, 33);
      c.fillStyle = '#0f3d42'; c.textAlign = 'center';
      c.font = '600 13px "Source Serif 4", Georgia, serif'; c.fillText('PMP', 25, 17);
      c.fillStyle = '#a9b9b4';
      for (const [y, l] of [[21, 30], [24.5, 24]]) c.fillRect(25 - l / 2, y, l, 1.1);
      c.fillStyle = '#d6a43c'; c.beginPath(); c.arc(25, 31, 3.3, 0, 7); c.fill();
    });
    const frame = group(box(58, 46, 4, paint.gold, 0, 0, 0), mesh(new PlaneGeometry(50, 38), page, 0, 23, 2.3));
    frame.rotation.x = -.16;
    return group(frame, box(22, 3, 20, paint.deep, 0, 0, -8));
  }

  function cap() {
    const g = group(box(46, 9, 34, paint.green, 0, 0, 0), box(42, 7.4, 31, paint.paper, 1.4, .8, 0), box(42, 8, 31, paint.deep, -1, 9, 1), rod(14, 12, paint.deep, 0, 17, 0, 15));
    const board = box(43, 2.2, 43, paint.deep, 0, 29, 0);
    board.rotation.y = .62;
    const cord = box(23, .9, 1.1, paint.gold, 11, 31.2, 6);
    cord.rotation.y = -.5;
    g.add(board, cord, rod(1.8, 1.6, paint.gold, 0, 31.2, 0), rod(.6, 12, paint.gold, 21, 20, 11.6), rod(1.9, 7, paint.gold, 21, 14, 11.6, 1));
    return g;
  }

  function bars() {
    const g = group(box(62, 3, 24, paint.paper, 0, 0, 0));
    [14, 25, 21, 40].forEach((h, i) => g.add(box(10.5, h, 13, i === 3 ? paint.gold : paint.green, -21 + i * 14, 3, 0)));
    return g;
  }

  function board() {
    const back = picture(66, 44, c => {
      c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 66, 44);
      c.fillStyle = '#0b7466';
      for (const x of [3, 24.5, 46]) c.fillRect(x, 3.5, 12, 2);
      c.fillStyle = '#d8e2dc';
      for (const x of [21.6, 43.4]) c.fillRect(x, 3, .7, 38);
    });
    const g = group(box(70, 48, 3, paint.deep, 0, 16, 0), mesh(new PlaneGeometry(66, 44), back, 0, 40, 1.8));
    const notes = [[-25, 50, paint.gold], [-25, 37.5, paint.green], [-25, 25, paint.note], [-2, 50, paint.green], [-2, 37.5, paint.gold], [20, 50, paint.green]];
    for (const [x, y, material] of notes) { const n = mesh(new BoxGeometry(12, 9.6, .8), material, x + 1.5, y - 1, 2.6); n.rotation.z = Math.sin(x * 3 + y) * .06; g.add(n); }
    for (const x of [-28, 28]) { const leg = box(3, 66, 3, paint.gold, x, 0, -3.5); g.add(leg, box(4, 2.6, 20, paint.deep, x, 0, -2)); }
    return g;
  }

  function microphone(high) {
    const g = group(rod(11, 3, paint.deep, 0, 0, 0, 10), rod(1.3, high, paint.gold, 0, 3, 0));
    const head = group(rod(3.4, 17, paint.deep, 0, -15, 0, 5), mesh(new TorusGeometry(5.7, 1.2, 10, 28).rotateX(Math.PI / 2), paint.gold, 0, 3, 0), mesh(new SphereGeometry(7.2, 28, 20), paint.sand, 0, 8, 0));
    head.position.set(0, high + 6, 2); head.rotation.x = .5;
    g.add(head);
    return g;
  }

  function book(cover, ratio) {
    const h = 66, w = h * ratio, t = 8;
    const g = group(mesh(new BoxGeometry(w - 1.4, h - 2.4, t - 1.8), paint.paper, .6, h / 2, 0), box(1.4, h, t, paint.deep, -w / 2, 0, 0), box(w, h, .9, paint.deep, 0, 0, -t / 2));
    const front = box(w, h, .9, paint.deep, 0, 0, t / 2);
    g.add(front, mesh(new PlaneGeometry(w, h), new MeshStandardMaterial({ map: cover, roughness: .6 }), 0, h / 2, t / 2 + .6));
    return g;
  }

  function globe() {
    const ball = group(mesh(new SphereGeometry(19, 36, 26), paint.green), ring(19.3, .5, paint.paper));
    for (const [y, r] of [[0, 19.3], [10, 16.5], [-10, 16.5]]) { const line = ring(r, .5, paint.paper); line.rotation.x = Math.PI / 2; line.position.y = y; ball.add(line); }
    for (const turn of [Math.PI / 3, -Math.PI / 3]) { const line = ring(19.3, .5, paint.paper); line.rotation.y = turn; ball.add(line); }
    const arm = ring(23, 1.5, paint.gold, Math.PI * 1.1);
    arm.rotation.z = -Math.PI * .62;
    const all = group(ball, arm, mesh(new SphereGeometry(2.6, 16, 12), paint.gold, 0, 23, 0), mesh(new SphereGeometry(2.6, 16, 12), paint.gold, 0, -23, 0));
    all.rotation.z = -.32;
    return group(put(all, 0, 38, 0), rod(15, 3, paint.deep, 0, 0, 0, 13), rod(2, 12, paint.gold, 0, 3, 0));
  }

  function shop() {
    const g = group(box(56, 32, 30, paint.paper, 0, 3, 0), box(62, 3, 36, paint.deep, 0, 0, 0), box(58, 4, 32, paint.sand, 0, 35, 0),
      box(12, 22, 1.4, paint.green, -15, 3, 15), box(25, 15, 1.4, paint.gold, 10, 8, 14.8), box(22, 12, 1.6, paint.deep, 10, 9.5, 15.2), rod(.9, 1.6, paint.gold, -11, 13, 16.4));
    const awning = new Group();
    for (let i = 0; i < 7; i++) awning.add(box(8.6, 1.8, 15, i % 2 ? paint.paper : paint.green, -25.8 + i * 8.6, 0, 7));
    awning.rotation.x = .5;
    g.add(put(awning, 0, 33.5, 13));
    return g;
  }

  function scales() {
    const g = group(rod(15, 3, paint.deep, 0, 0, 0, 13), rod(1.7, 50, paint.gold, 0, 3, 0), mesh(new SphereGeometry(3.2, 18, 14), paint.gold, 0, 55, 0));
    const beam = group(box(54, 2, 2.4, paint.gold, 0, -1, 0));
    beam.rotation.z = -.1;
    g.add(put(beam, 0, 48, 0));
    for (const side of [-1, 1]) {
      const x = side * 26, y = 48 - side * 2.6;
      for (const lean of [-1, 1]) { const cord = mesh(new CylinderGeometry(.4, .4, 24, 6), paint.deep, x + lean * 4.6, y - 12, 0); cord.rotation.z = lean * .4; g.add(cord); }
      g.add(rod(8.5, 2.6, paint.gold, x, y - 26, 0, 11));
      if (side > 0) for (let i = 0; i < 4; i++) g.add(rod(6, 2, paint.gold, x + (i % 2 ? .6 : -.4), y - 23 + i * 2.4, 0));
      else g.add(box(11, 9, 8, paint.green, x, y - 23.4, 0));
    }
    return g;
  }

  function briefcase() {
    const body = cut(roundedBox(54, 34, 6), 15, paint.deep, 1.4), handle = ring(8.5, 1.7, paint.gold, Math.PI);
    body.position.set(0, 19.5, -7.5);
    return group(body, put(handle, 0, 37.5, 0), box(57.4, 2, 18.6, paint.gold, 0, 20, 0), box(6, 7, 1.6, paint.gold, -15, 17.5, 9.3), box(6, 7, 1.6, paint.gold, 15, 17.5, 9.3));
  }

  function rocket() {
    const turned = (points, material) => mesh(new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), 32), material);
    const g = group(rod(20, 3, paint.deep, 0, 0, 0, 18), rod(20.3, 1.2, paint.gold, 0, 3, 0),
      turned([[0, 12], [7, 12], [10.5, 22], [11, 34], [9, 46], [6.6, 52]], paint.paper), turned([[6.6, 52], [3.6, 60], [0, 66]], paint.gold), turned([[0, 7], [5.4, 7], [7, 12.4]], paint.gold));
    const fin = new Shape();
    fin.moveTo(8, 0); fin.quadraticCurveTo(19, -4, 20, -17); fin.quadraticCurveTo(13, -11, 7, -11); fin.closePath();
    for (let i = 0; i < 4; i++) { const f = cut(fin, 1.6, paint.green, .5); f.position.y = 24; const holder = group(f); holder.rotation.y = i * Math.PI / 2 + .6; g.add(holder); }
    const window = ring(4.2, 1.2, paint.gold), glass = mesh(new SphereGeometry(4, 20, 14), paint.deep, 0, 38, 8);
    glass.scale.z = .5;
    g.add(put(window, 0, 38, 9.8), glass);
    return g;
  }

  function bubbles() {
    const bubble = (w, h, material, dots, side) => {
      const s = roundedBox(w, h, 7), tail = new Shape();
      tail.moveTo(side * w * .12, -h / 2 + 2); tail.lineTo(side * w * .36, -h / 2 + 2); tail.lineTo(side * w * .38, -h / 2 - 9); tail.closePath();
      const g = group(cut(s, 5, material), cut(tail, 5, material));
      for (const x of [-8, 0, 8]) g.add(mesh(new SphereGeometry(2.3, 16, 12), dots, x, 0, 6.6));
      return g;
    };
    const back = bubble(42, 26, paint.green, paint.paper, -1), front = bubble(36, 23, paint.paper, paint.gold, 1);
    back.rotation.y = .14; front.rotation.y = -.12;
    return group(put(back, -9, 45, -7), put(front, 13, 23, 6), box(56, 3, 24, paint.deep, 0, 0, 0), rod(1.5, 30, paint.gold, -16, 3, -5), rod(1.5, 10, paint.gold, 14, 3, 7));
  }

  function trophy() {
    const cup = mesh(new LatheGeometry([[0, 18], [4, 18], [2.6, 25], [3, 28], [11, 33], [15, 43], [16.5, 55], [15, 55], [13, 43], [9, 36], [0, 33]].map(([x, y]) => new Vector2(x, y)), 40), paint.gold);
    const g = group(cup, box(26, 10, 22, paint.deep, 0, 0, 0), box(21, 4, 18, paint.green, 0, 10, 0), rod(7, 4.4, paint.gold, 0, 14, 0, 5), box(13, 4.5, 1, paint.gold, 0, 2.6, 11));
    for (const side of [-1, 1]) { const ear = ring(7, 1.4, paint.gold, Math.PI * 1.1); ear.rotation.z = side > 0 ? -Math.PI * .6 : Math.PI * .5; g.add(put(ear, side * 15.5, 46, 0)); }
    return g;
  }

  const rosette = r => { const s = new Shape(); for (let i = 0; i <= 180; i++) { const a = i / 180 * Math.PI * 2, d = r * (.95 + .05 * Math.cos(a * 16)); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); } return s; };
  function medal(r, enamel) {
    const disc = mesh(new CylinderGeometry(r * .74, r * .74, 1.6, 40).rotateX(Math.PI / 2), enamel, 0, 0, 4.2), g = group(cut(rosette(r), 3, paint.gold, .8), disc);
    for (const side of [-1, 1]) { const band = box(r * .62, r * 1.5, 1.4, side > 0 ? paint.green : paint.deep, 0, -r * 1.9, -1); band.rotation.z = side * .3; g.add(band); }
    return g;
  }
  function medals() {
    const g = group(box(70, 4, 22, paint.deep, 0, 0, 0), box(70.6, 1.4, 22.6, paint.gold, 0, 4, 0));
    [[-23, 27, paint.green], [0, 37, paint.deep], [23, 27, paint.green]].forEach(([x, y, enamel], i) => {
      const m = medal(12, enamel);
      m.add(mesh(new SphereGeometry(3.4, 18, 12), paint.gold, 0, 0, 4.4));
      g.add(put(m, x, y, i === 1 ? -3 : 3), rod(1.2, y - 6, paint.gold, x, 4, i === 1 ? -5 : 1));
    });
    return g;
  }
  function star() {
    const five = new Shape();
    for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? 5 : 11.5; five[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); }
    const m = medal(20, paint.green), s = cut(five, 1.6, paint.gold, .6);
    s.position.z = 5;
    m.add(s);
    return group(put(m, 0, 37, 0), box(26, 4, 20, paint.deep, 0, 0, 0), rod(1.6, 26, paint.gold, 0, 4, -3));
  }

  function lectern() {
    const top = box(42, 3, 24, paint.gold, 0, 46, 1), mic = rod(.9, 16, paint.deep, 9, 48, -2);
    top.rotation.x = .24; mic.rotation.x = .25;
    return group(box(26, 44, 15, paint.green, 0, 3, 0), box(34, 3, 24, paint.deep, 0, 0, 0), box(15, 15, 1.4, paint.gold, 0, 20, 7.6), top, mic, mesh(new SphereGeometry(3.4, 18, 14), paint.sand, 9, 65, 2));
  }

  function hourglass() {
    const curve = [[13, 0], [13.5, 4], [11, 13], [3, 20.5], [1.6, 22], [3, 23.5], [11, 31], [13.5, 40], [13, 44]].map(([x, y]) => new Vector2(x, y));
    const glass = mesh(new LatheGeometry(curve, 36), paint.glass, 0, 6, 0);
    const g = group(glass, rod(20, 4, paint.deep, 0, 0, 0), rod(17, 2, paint.gold, 0, 4, 0), rod(17, 2, paint.gold, 0, 50, 0), rod(20, 4, paint.deep, 0, 52, 0),
      rod(11, 11, paint.gold, 0, 6.5, 0, 2), rod(2, 8, paint.gold, 0, 30, 0, 9), rod(.6, 14, paint.gold, 0, 17, 0));
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + Math.PI / 6; g.add(rod(1.4, 46, paint.gold, Math.cos(a) * 16.5, 5, Math.sin(a) * 16.5)); }
    return g;
  }

  function database() {
    const g = new Group();
    [paint.deep, paint.green, paint.deep].forEach((material, i) => g.add(rod(20, 14, material, 0, i * 17, 0), rod(20.6, 3, paint.gold, 0, i * 17 + 14, 0)));
    for (let i = 0; i < 3; i++) for (const x of [-5, 0, 5]) g.add(mesh(new SphereGeometry(1.4, 12, 8), x ? paint.paper : paint.gold, x, i * 17 + 7, 19.4));
    return g;
  }

  function podcast() {
    const sign = drawn(256, 96, (c, w, h) => {
      c.fillStyle = '#0f3d42'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#f0c766'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 50px Inter, system-ui, sans-serif'; c.fillText('ON AIR', w / 2, h / 2 + 3);
    });
    const plate = mesh(new PlaneGeometry(36, 13.5), new MeshStandardMaterial({ map: sign, roughness: .6 }), 15, 10.4, 7.2);
    return group(put(microphone(34), -13, 0, 0), box(40, 17, 6, paint.gold, 15, 2, 4), box(44, 2, 12, paint.deep, 15, 0, 4), plate);
  }

  const shape = map => map.image.width / map.image.height, [first, second] = covers;
  const all = { shield, bank, globe, shop, scales, certificate, coins, briefcase, rocket, cap, bars, bubbles, trophy, board, medals, star, lectern, hourglass, database, podcast,
                microphone: () => microphone(50), book1: () => book(first, shape(first)), book2: () => book(second, shape(second)) };
  return name => all[name] && fuse(all[name]());
}
