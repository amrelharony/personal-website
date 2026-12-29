// Cairo as a paper theatre, the view through the arch in the intro. Loaded by intro-3d.js.
//
// Everything is drawn in the units of the arch (364 wide, origin at its centre), as it looks from the
// place where the camera ends up. layer() then moves each sheet back and enlarges it to match, so the
// drawing stays the same and the depth shows while the camera moves.
import {
  BoxGeometry, Color, ExtrudeGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry,
  Quaternion, Shape, ShapeGeometry, Vector3,
} from './vendor/three-0.188.0/three.min.js';
import { EYE, VIEW } from './hero-scene-3d.js';
import { drawn, roundedBox } from './studio-3d.js';

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const part = (t, from, to) => clamp((t - from) / (to - from));
export const smooth = t => t * t * (3 - 2 * t);
export const settle = t => 1 - (1 - t) ** 3;
export const spring = t => t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.1 * (t - 1) ** 3 + 1.1 * (t - 1) ** 2;
export const mix = (a, b, t) => a + (b - a) * t;
// The same drawing every time, so the intro can be filmed and checked.
export const dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;

// Two colours are the bottom and the top of a sheet. The colours of the sky are in Css/style.css, because it shows before this file is here.
const HOURS = {
  morning: { sun: '#fbc34a', at: [36, 58], from: 6, size: 25, ring: '#ffe3a0', pyramid: ['#e2b16c', '#f2d49c'], shade: '#c78f50', city: ['#a5cfbd', '#77b09f'],
             window: '#d9ecdc', bank: ['#5da08b', '#3a8a76'], water: ['#b5dccd', '#8cc8b8', '#5fae9d', '#358e80'], near: ['#0d574e', '#1d7a6d'],
             cloud: ['#fff3d9', '#fffdf6'], sail: '#fffaf0', hull: '#ae602d', lit: 0, birds: '#2d6f66' },
  midday:  { sun: '#ffd457', at: [-20, 104], from: 46, size: 21, ring: '#fff0bd', pyramid: ['#eccb8c', '#fae7bd'], shade: '#d3a562', city: ['#84c4b0', '#55a592'],
             window: '#c9e7d9', bank: ['#3f9a83', '#1f7d6a'], water: ['#93d3c4', '#62baa9', '#34a091', '#127c70'], near: ['#004f48', '#04766a'],
             cloud: ['#e3f1e6', '#ffffff'], sail: '#ffffff', hull: '#ae602d', lit: 0, birds: '#17665d' },
  dusk:    { sun: '#f8973a', at: [30, 10], from: 36, size: 33, ring: '#fbc071', pyramid: ['#8d4b2c', '#b8683b'], shade: '#6d3822', city: ['#8a6450', '#3f5557'],
             window: '#ffd98c', bank: ['#2b5a55', '#173f41'], water: ['#e0a068', '#a88060', '#4d6f6b', '#1b4d51'], near: ['#08282d', '#124347'],
             cloud: ['#e79b68', '#f8c897'], sail: '#ffe6bf', hull: '#5c2c17', lit: .7, birds: '#173f41' },
  night:   { sun: '#fbf3dc', at: [40, 82], from: 34, size: 22, ring: '#4f8088', pyramid: ['#2b5b64', '#447c82'], shade: '#1f4951', city: ['#1c4750', '#112f37'],
             window: '#ffd070', bank: ['#123840', '#0b272e'], water: ['#2f6d76', '#20565f', '#15424b', '#0c2f37'], near: ['#04161a', '#0d2f36'],
             cloud: ['#23505a', '#35666f'], sail: '#d9e6de', hull: '#07191d', lit: 1, birds: '' },
};
// How much of the colour the weather takes, how many clouds it brings and how hard it rains.
const SKIES = {
  clear: { grey: 0, clouds: 2, rain: 0, wind: 1 }, cloud: { grey: .3, clouds: 7, rain: 0, wind: 1.3 },
  rain: { grey: .38, clouds: 8, rain: 1, wind: 1.7 }, storm: { grey: .52, clouds: 9, rain: 1.5, wind: 3 },
};
const GREY = { morning: '#8fa8a4', midday: '#88a5a3', dusk: '#5a6462', night: '#142c33' };

const line = points => { const s = new Shape(); points.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; };
const disc = (x, y, r) => { const s = new Shape(); s.absarc(x, y, r, 0, Math.PI * 2, false); return s; };
const block = (x, y, w, h) => line([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
// One outline around a row of circles that stand on a line.
function puffs(circles, base) {
  const from = Math.min(...circles.map(([x, , r]) => x - r)), to = Math.max(...circles.map(([x, , r]) => x + r)), points = [[from, base]], n = Math.ceil((to - from) / .8);
  for (let i = 0; i <= n; i++) {
    const at = from + (to - from) * i / n;
    points.push([at, Math.max(base, ...circles.map(([x, y, r]) => Math.abs(at - x) < r ? y + Math.sqrt(r * r - (at - x) ** 2) : base))]);
  }
  points.push([to, base]);
  return line(points);
}

export function makeCairo({ hour, weather, sky, few }) {
  const c = HOURS[hour], air = SKIES[weather], random = dice(41), stage = new Group(), layers = [], grey = new Color(GREY[hour]), moving = [];
  const tone = colour => '#' + new Color(colour).lerp(grey, air.grey).getHexString();
  const flat = (colour, more) => new MeshBasicMaterial({ color: tone(colour), toneMapped: false, ...more });

  // A sheet of the theatre at depth z. order: when it stands up, like a page of a pop-up book.
  function layer(z, order = -1) {
    const g = new Group(), k = (VIEW - z) / VIEW;
    g.scale.set(k, k, 1);
    g.position.set(0, EYE * (1 - k), z);
    stage.add(g);
    layers.push({ g, y: g.position.y, order, k });
    return g;
  }
  const range = shapes => {
    const all = shapes.flatMap(s => s.getPoints(8)), xs = all.map(p => p.x), ys = all.map(p => p.y);
    return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  };
  // Cut from paper: coloured from bottom to top, with a pale edge and a soft shadow on whatever is behind.
  function paper(shapes, [low, high], { thick = 5, shadow = .22, edge = .22, span } = {}) {
    shapes = [shapes].flat();
    const [x0, x1, y0, y1] = range(shapes), [from, to] = span || [y0, y1];
    const map = drawn(2, 128, (p, w, h) => { const g = p.createLinearGradient(0, h, 0, 0); g.addColorStop(0, tone(low)); g.addColorStop(1, tone(high)); p.fillStyle = g; p.fillRect(0, 0, w, h); });
    map.repeat.set(0, 1 / (to - from)); map.offset.y = -from / (to - from);
    const side = '#' + new Color(tone(high)).lerp(new Color('#fffaf0'), edge).getHexString();
    const front = new MeshBasicMaterial({ map, toneMapped: false });
    const m = new Mesh(new ExtrudeGeometry(shapes, { depth: thick, bevelEnabled: false, curveSegments: 20 }), [front, new MeshBasicMaterial({ color: side, toneMapped: false })]);
    const g = new Group();
    g.add(m);
    if (shadow) {
      const room = 16, w = x1 - x0 + room * 2, h = y1 - y0 + room * 2, k = Math.min(1.6, 512 / Math.max(w, h));
      const blur = drawn(Math.ceil(w * k), Math.ceil(h * k), (p, pw, ph) => {
        p.shadowColor = '#04191e'; p.shadowBlur = 11 * k; p.shadowOffsetX = pw * 2;
        for (const s of shapes) {
          p.beginPath();
          s.getPoints(8).forEach((q, i) => p[i ? 'lineTo' : 'moveTo']((q.x - x0 + room) * k - pw * 2, ph - (q.y - y0 + room) * k));
          p.fill();
        }
      });
      const under = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: blur, transparent: true, opacity: shadow, depthWrite: false, toneMapped: false }));
      under.position.set((x0 + x1) / 2 + 3, (y0 + y1) / 2 - 5, -9);
      g.add(under);
    }
    return g;
  }
  const print = (shapes, colour, z = 5.4) => { const m = new Mesh(new ShapeGeometry(shapes, 16), flat(colour)); m.position.z = z; return m; };

  // Sky, stars and the sun or the moon.
  const heaven = new Mesh(new PlaneGeometry(760, 620), new MeshBasicMaterial({ toneMapped: false, map: drawn(4, 512, (p, w, h) => {
    const g = p.createLinearGradient(0, h * .12, 0, h * .62);
    sky.forEach((colour, i) => g.addColorStop(i / (sky.length - 1), tone(colour)));
    p.fillStyle = g; p.fillRect(0, 0, w, h);
  }) }));
  heaven.position.y = 20;
  layer(-1000).add(heaven);
  const at = new Matrix4(), spot = new Vector3(), size = new Vector3(), turn = new Quaternion(), front = new Vector3(0, 0, 1);
  if (hour === 'night') {
    const stars = new InstancedMesh(new ShapeGeometry(line([[0, 1], [.2, .2], [1, 0], [.2, -.2], [0, -1], [-.2, -.2], [-1, 0], [-.2, .2]])), flat('#fdf3d4'), 74);
    const places = Array.from({ length: 74 }, () => ({ x: (random() - .5) * 560, y: 4 + random() * 200, r: .8 + random() ** 3 * 3.6, p: random() * 9 }));
    stars.frustumCulled = false;
    layer(-990).add(stars);
    moving.push(t => { places.forEach((s, i) => stars.setMatrixAt(i, at.compose(spot.set(s.x, s.y, 0), turn.identity(), size.setScalar(s.r * settle(part(t, s.p * .1, s.p * .1 + .5)) * (.8 + .2 * Math.sin(t * 3 + s.p)))))); stars.instanceMatrix.needsUpdate = true; });
  }
  const sun = new Group(), halo = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, opacity: .75 * (1 - air.grey), map: drawn(128, 128, (p, w) => {
    const g = p.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, c.ring); g.addColorStop(.4, c.ring + '66'); g.addColorStop(1, c.ring + '00');
    p.fillStyle = g; p.fillRect(0, 0, w, w);
  }) }));
  halo.scale.setScalar(c.size * 8);
  const wide = print(disc(0, 0, c.size * 1.42), c.ring, 1), warm = print(disc(0, 0, c.size), c.sun, 3);
  wide.material.transparent = true; wide.material.opacity = .55;
  sun.add(halo, wide, warm);
  if (hour === 'night') sun.add(print([disc(-6, 5, 4.6), disc(7, -4, 3), disc(3, 10, 2)], '#e6dabb', 4));
  layer(-960).add(sun);
  // It waits below the greeting, and goes on when the greeting has gone.
  moving.push(t => { sun.position.set(c.at[0], mix(c.from, c.at[1], smooth(part(t, 1, 3))) - (hour === 'dusk' ? -16 : 16) * (1 - settle(part(t, 0, 1))), 0); });

  // Clouds, each of two sheets. The far ones hang behind the pyramids and the near ones in front of them.
  const cloud = k => {
    const row = [[-30, 0, 11], [-14, 7, 16], [6, 11, 19], [24, 4, 14], [38, -1, 9]], cut = (dx, dy, s) => puffs(row.map(([x, y, r]) => [(x + dx) * k, (y + dy) * k, r * s * k]), (dy - 10) * k);
    const g = new Group(), rear = paper(cut(7, 5, .92), c.cloud, { shadow: .1 });
    rear.position.z = -7;
    g.add(rear, paper(cut(0, 0, 1), c.cloud, { shadow: .14 }));
    return g;
  };
  const high = [[-104, 116, .8, 0], [120, 92, .62, 0], [54, 84, 1.15, 1], [-40, 132, 1.2, 0], [-128, 70, 1.05, 1], [104, 138, 1.3, 1], [4, 108, 1, 1], [-86, 92, 1.3, 1], [66, 118, 1.35, 1]];
  const sheets = [layer(-820), layer(-560)];
  high.slice(0, air.clouds).forEach(([x, y, k, near], i) => {
    const m = cloud(k);
    sheets[near].add(m);
    moving.push(t => m.position.set(x + (i % 2 ? 1 : -1) * 90 * (1 - settle(part(t, 0, 1.5))) + t * 2.2 * air.wind, y + Math.sin(t + i) * 1.2, i * 2));
  });

  // Birds in the light hours.
  if (c.birds && weather !== 'storm') {
    const flock = layer(-600), birds = Array.from({ length: 5 }, (_, i) => {
      const wing = new Shape(); wing.moveTo(0, 0); wing.quadraticCurveTo(4, 5, 11, 4); wing.quadraticCurveTo(5, 2, 0, -1.6);
      const left = print(wing, c.birds, 0), right = print(wing, c.birds, 0), b = new Group();
      left.scale.x = -1; left.material.side = 2;
      b.add(left, right); b.scale.setScalar(.6 + random() * .35); flock.add(b);
      return { b, x: -i * 14 + (i % 2) * 6, y: (i % 2 ? 1 : -1) * i * 4, p: random() * 6 };
    });
    moving.push(t => birds.forEach(({ b, x, y, p }) => {
      b.position.set(-88 + x + t * 38, 44 + y + t * 7 + Math.sin(t * 2 + p) * 2, 0);
      for (const wing of b.children) wing.scale.y = Math.sin(t * 11 + p) * .8 + .3;
    }));
  }

  // The pyramids of Giza. The side away from the sun is darker.
  const giza = layer(-720, 0), dark = c.at[0] > 0 ? -1 : 1;
  for (const [x, w, h, z] of [[-6, 88, 50, 0], [62, 134, 84, 14], [118, 60, 34, 26]]) {
    const base = -42, edge = x - dark * w * .13, g = new Group();
    g.add(paper(line([[x - w / 2, base], [x + w / 2, base], [x, base + h]]), c.pyramid, { span: [base, base + 84] }), print(line([[x, base + h], [edge, base], [x + dark * w / 2, base]]), c.shade));
    g.position.z = z;
    giza.add(g);
  }
  giza.add(paper(block(-340, -120, 680, 80), [c.pyramid[0], c.pyramid[0]], { shadow: 0 }));

  // The city: flats, the Citadel, a minaret and the Cairo Tower.
  const city = layer(-520, 1), ground = -66, roofs = [[-330, ground - 60]], windows = [];
  for (let x = -330; x < 330;) {
    const w = 15 + random() * 17, near = Math.abs(x + 34) < 56, h = (near ? 11 : 15) + random() * (Math.abs(x) > 150 ? 44 : near ? 16 : 25);
    if (x > -152 && x + w < -78) roofs.push([x, ground + 2], [x + w, ground + 2]);
    else {
      const y = ground + h, hut = random() > .5 ? 4 : 0;
      roofs.push([x, y], [x + w * .3, y], [x + w * .3, y + hut], [x + w * .3 + 5, y + hut], [x + w * .3 + 5, y], [x + w, y]);
      for (let wx = x + 3; wx < x + w - 4; wx += 5) for (let wy = ground + h - 6; wy > ground - 4; wy -= 6.4) windows.push([wx + 1.3, wy, random()]);
    }
    x += w;
  }
  roofs.push([roofs.at(-1)[0], ground - 60]);
  const mirrored = (x, points) => line([...points.map(([dx, y]) => [x + dx, ground + y]), ...points.slice().reverse().map(([dx, y]) => [x - dx, ground + y])]);
  const dome = (x, y, r, tall = 1) => { const s = new Shape(); s.moveTo(x - r, ground + y); s.bezierCurveTo(x - r * 1.05, ground + y + r * .85 * tall, x - r * .4, ground + y + r * 1.1 * tall, x, ground + y + r * 1.32 * tall); s.bezierCurveTo(x + r * .4, ground + y + r * 1.1 * tall, x + r * 1.05, ground + y + r * .85 * tall, x + r, ground + y); s.closePath(); return s; };
  const minaret = x => mirrored(x, [[3.2, 0], [2.7, 34], [4, 35.5], [4, 38], [2.2, 38.5], [2, 58], [3, 59.5], [3, 61.5], [1.7, 62], [1.5, 70], [0, 86]]);
  const citadel = [block(-150, ground - 60, 70, 78), dome(-115, 17, 15), dome(-134, 17, 7.5), dome(-96, 17, 7.5), dome(-125, 12, 5), minaret(-143), minaret(-87), block(-115.5, ground + 34, 1, 9)];
  const tower = mirrored(-47, [[7, -50], [5.4, 0], [3.5, 60], [3.3, 92], [4.6, 97], [8.4, 104], [8.4, 106.5], [5.4, 107.5], [5.4, 112], [3, 113], [2.6, 118], [.7, 119], [.5, 134], [0, 135]]);
  const skyline = [ground - 6, ground + 96];
  const town = paper(line(roofs), c.city, { span: skyline }), back = paper([...citadel, minaret(16)], [c.city[0], c.city[1]], { span: [ground - 30, ground + 150] });
  back.position.z = -22;
  const lattice = [];
  for (let y = 4; y < 88; y += 7) { const w = mix(4.4, 2.5, y / 88); lattice.push(line([[-47, ground + y], [-47 + w, ground + y + 3], [-47, ground + y + 6], [-47 - w, ground + y + 3]])); }
  const tall = new Group();
  tall.add(paper(tower, c.city, { span: skyline }), print(lattice, c.city[0]));
  tall.position.z = -11;
  city.add(back, tall, town);
  // At night the lights go on one after another.
  const panes = new InstancedMesh(new PlaneGeometry(2.3, 3), flat(c.window), windows.length), on = windows.filter(w => !c.lit || w[2] < .52 * c.lit + .1);
  panes.count = on.length; panes.position.z = 5.5; panes.frustumCulled = false;
  if (!c.lit) { panes.material.transparent = true; panes.material.opacity = .62; }
  city.add(panes);
  let lights = -1;
  moving.push(t => {
    const now = c.lit ? part(t, .3, 2.5) : 1;
    if (now === lights) return;
    lights = now;
    on.forEach(([x, y, r], i) => { const k = c.lit ? spring(part(now, (r * 31 % 1) * .8, (r * 31 % 1) * .8 + .16)) : 1; panes.setMatrixAt(i, at.makeScale(k || .001, k || .001, 1).setPosition(x, y, 0)); });
    panes.instanceMatrix.needsUpdate = true;
  });

  // Date palms on the far bank and one tall palm on the near one.
  function palm(x, y, tall, r, lean) {
    const top = [x + lean, y + tall], trunk = new Shape(), w = r * .07;
    trunk.moveTo(x - w * 1.5, y); trunk.quadraticCurveTo(x + lean * .2 - w, y + tall * .55, top[0] - w, top[1]); trunk.lineTo(top[0] + w, top[1]); trunk.quadraticCurveTo(x + lean * .2 + w * 1.2, y + tall * .5, x + w * 1.7, y); trunk.closePath();
    const leaves = Array.from({ length: 11 }, (_, i) => {
      const a = mix(-.55, Math.PI + .55, i / 10), out = r * (.86 + (i % 2) * .16), ex = top[0] + Math.cos(a) * out, ey = top[1] + Math.sin(a) * out * .8 - r * .3, mx = top[0] + Math.cos(a) * out * .55, my = top[1] + Math.sin(a) * out * .62 + r * .24;
      const s = new Shape(); s.moveTo(top[0] - r * .03, top[1] - r * .03); s.quadraticCurveTo(mx, my + r * .1, ex, ey); s.quadraticCurveTo(mx, my - r * .14, top[0] + r * .03, top[1] - r * .03); s.closePath();
      return s;
    });
    return [trunk, ...leaves];
  }
  const shore = layer(-440, 2), bushes = [];
  for (let x = -330; x < 340; x += 13 + random() * 9) bushes.push([x, -80 + random() * 5, 8 + random() * 6]);
  shore.add(paper(puffs(bushes, -150), c.bank, { span: [-96, -66] }));
  const grove = new Group();
  for (const [x, h, r, lean] of [[-72, 27, 15, 3], [-20, 22, 12, -3], [9, 30, 15, 4], [82, 25, 14, -4], [98, 34, 17, 3], [-140, 30, 16, 4], [-162, 22, 13, -3], [150, 28, 15, 3], [-214, 30, 16, 3], [214, 26, 15, -3]])
    grove.add(paper(palm(x, -78, h, r, lean), [c.bank[1], c.bank[1]], { thick: 3, shadow: .12 }));
  grove.position.z = 7;
  shore.add(grove);

  // The Nile: four strips of waves that slide past each other, and boats between them.
  const wave = (y, step, tall) => {
    const s = new Shape();
    s.moveTo(-380, -260); s.lineTo(-380, y);
    for (let x = -380; x < 380; x += step) { s.quadraticCurveTo(x + step * .5, y - tall, x + step * .82, y + tall * .5); s.quadraticCurveTo(x + step * .92, y + tall * .9, x + step, y); }
    s.lineTo(380, -260); s.closePath();
    return s;
  };
  const strips = [[-390, -82, 17, 2.6], [-330, -97, 23, 3.6], [-265, -115, 30, 4.6], [-205, -136, 40, 6]].map(([z, y, step, tall], i) => {
    const g = layer(z, 3 + i * .6), m = paper(wave(y, step, tall), [c.water[Math.min(3, i + 1)], c.water[i]], { shadow: .16, span: [y - 34, y + 4] });
    g.add(m);
    moving.push(t => { m.position.x = Math.sin(t * .9 * Math.sqrt(air.wind) + i * 1.9) * step * .3 + (i % 2 ? 1 : -1) * t * 3; m.position.y = Math.sin(t * 1.5 + i * 2.3) * 1.3 * Math.sqrt(air.wind); });
    return g;
  });
  // The light of the sun on the water.
  const glints = new InstancedMesh(new ShapeGeometry(roundedBox(1, .16, .08)), flat(hour === 'midday' ? '#f3fbe9' : c.sun, { transparent: true, opacity: .8 * (1 - air.grey) }), 26);
  const shine = Array.from({ length: 26 }, (_, i) => ({ y: -88 - (i / 26) ** 1.3 * 46, x: (random() - .5) * (8 + i * 1.5), w: 4 + random() * (5 + i * .7), p: random() * 6 }));
  glints.frustumCulled = false; glints.renderOrder = 1;
  glints.material.depthTest = false;
  strips[0].add(glints);
  moving.push(t => { shine.forEach((s, i) => glints.setMatrixAt(i, at.compose(spot.set(c.at[0] * .8 + s.x + Math.sin(t * 1.3 + s.p) * 2, s.y, 6), turn.identity(), size.set(s.w * (.55 + .45 * Math.sin(t * 2.6 + s.p)) * part(t, .7, 1.4) * (1 - part(t, 3.8, 4)) + .01, 5, 1)))); glints.instanceMatrix.needsUpdate = true; });

  function felucca(k) {
    const hull = new Shape(); hull.moveTo(-25 * k, 3.5 * k); hull.quadraticCurveTo(-13 * k, -8 * k, 9 * k, -7 * k); hull.quadraticCurveTo(22 * k, -6 * k, 28 * k, 6 * k); hull.quadraticCurveTo(2 * k, 0, -25 * k, 3.5 * k);
    const sail = new Shape(); sail.moveTo(-17 * k, 5 * k); sail.quadraticCurveTo(6 * k, 32 * k, 14 * k, 66 * k); sail.quadraticCurveTo(25 * k, 30 * k, 20 * k, 6 * k); sail.quadraticCurveTo(2 * k, 2 * k, -17 * k, 5 * k);
    const seams = [.3, .52, .74].map(u => { const s = new Shape(); s.moveTo(mix(-17, 14, u) * k, (5 + 61 * u ** 1.12) * k); s.lineTo(mix(20, 21, u) * k, (6 + 26 * u) * k); s.lineTo(mix(20, 21, u) * k, (7 + 26 * u) * k); s.lineTo(mix(-17, 14, u) * k, (6 + 61 * u ** 1.12) * k); return s; });
    const g = new Group(), cloth = new Group();
    cloth.add(paper(sail, [c.sail, c.sail], { thick: 2, shadow: .2 }), print(seams, hour === 'night' ? '#a9c3bd' : '#e8d3a8', 2.4));
    const wood = paper(hull, [c.hull, c.hull], { thick: 6, shadow: .2 });
    wood.position.z = 3;
    g.add(cloth, wood);
    return g;
  }
  [[-298, -103, .92, -104, 27, 0], [-366, -86, .46, 92, -9, 2]].forEach(([z, y, k, x, pace, p]) => {
    const g = layer(z, 3.6), boat = felucca(k);
    boat.scale.x = Math.sign(pace);
    g.add(boat);
    moving.push(t => { boat.position.set(x + t * pace, y + Math.sin(t * 1.8 + p) * 1.8 * Math.sqrt(air.wind), 0); boat.rotation.z = (Math.sin(t * 1.5 + p) * .03 - .025 * (air.wind - 1)) * Math.sign(pace); });
  });

  // The near bank, with reeds and a palm that frames the view.
  const near = layer(-128, 5), mound = new Shape();
  mound.moveTo(-340, -260); mound.lineTo(-340, -118); mound.bezierCurveTo(-190, -128, -110, -160, 0, -164); mound.bezierCurveTo(90, -167, 170, -140, 340, -126); mound.lineTo(340, -260); mound.closePath();
  near.add(paper(mound, c.near, { span: [-190, -120] }));
  const reeds = [];
  for (const [x, y, n] of [[-128, -154, 8], [-96, -160, 6], [122, -156, 7], [146, -150, 7], [-172, -146, 7]]) for (let i = 0; i < n; i++) {
    const a = (i / (n - 1) - .5) * 1.1, h = 20 + random() * 20, ex = x + Math.sin(a) * h, ey = y + Math.cos(a) * h, s = new Shape();
    s.moveTo(x - 1.6, y - 4); s.quadraticCurveTo(x + Math.sin(a) * h * .3 - 1.6, y + h * .5, ex, ey); s.quadraticCurveTo(x + Math.sin(a) * h * .3 + 1.8, y + h * .45, x + 1.6, y - 4); s.closePath();
    reeds.push(s);
  }
  const grass = paper(reeds, [c.near[0], c.near[1]], { thick: 3, shadow: .12 });
  grass.position.z = 4;
  near.add(grass);
  const shade = layer(-96, 5.6);
  [[-172, -168, 188, 88, 18], [186, -170, 162, 76, -16]].forEach(([x, y, h, r, lean], i) => {
    const g = new Group(), m = paper(palm(0, 0, h, r, lean), c.near, { thick: 4, shadow: .2 });
    g.add(m); g.position.set(x, y, i * 5);
    shade.add(g);
    moving.push(t => { g.rotation.z = Math.sin(t * 1.2 * Math.sqrt(air.wind) + i * 2) * .008 * air.wind - .012 * (air.wind - 1); });
  });

  // Rain, and one bolt cut from yellow paper. It glows up once and never flickers.
  if (air.rain) {
    const n = Math.round((few ? 110 : 190) * air.rain), drops = new InstancedMesh(new BoxGeometry(.55, 13, .2), flat(hour === 'night' || hour === 'dusk' ? '#cfe6e2' : '#f4fbf6', { transparent: true, opacity: .62 }), n);
    const fall = Array.from({ length: n }, () => ({ x: (random() - .5) * 640, y: random() * 460, z: -random() * 440, v: 420 + random() * 160 }));
    drops.frustumCulled = false;
    const g = layer(-84), slant = -.05 * air.wind;
    g.add(drops);
    turn.setFromAxisAngle(front, slant);
    const tilt = turn.clone();
    moving.push(t => { fall.forEach((d, i) => { const y = 250 - ((d.y + d.v * t) % 460); drops.setMatrixAt(i, at.compose(spot.set(d.x + (250 - y) * slant, y, d.z), tilt, size.setScalar(1 - d.z / VIEW))); }); drops.instanceMatrix.needsUpdate = true; });
  }
  if (weather === 'storm') {
    const yellow = [new MeshBasicMaterial({ color: '#ffd45c', toneMapped: false }), new MeshBasicMaterial({ color: '#fff0be', toneMapped: false })], g = layer(-600);
    const bolt = new Mesh(new ExtrudeGeometry(line([[-4, 42], [10, 42], [3, 18], [12, 18], [-9, -21], [-2, 8], [-12, 8]]), { depth: 5, bevelEnabled: false }), yellow);
    const glow = new Mesh(new PlaneGeometry(300, 300), new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: drawn(64, 64, (p, w) => { const r = p.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, '#fff1c4'); r.addColorStop(1, '#fff1c400'); p.fillStyle = r; p.fillRect(0, 0, w, w); }) }));
    bolt.position.set(104, 30, 0); glow.position.set(104, 44, -12);
    g.add(bolt, glow);
    moving.push(t => { const u = part(t, .8, 3), k = settle(part(u, 0, .14)) * (1 - smooth(part(u, .8, 1))); bolt.visible = k > .001; bolt.scale.setScalar(Math.max(.001, k)); glow.material.opacity = .5 * smooth(part(u, 0, .2)) * (1 - smooth(part(u, .3, 1))); });
  }

  // sun: where it stands and how big it is, because it comes forward later and fills the arch.
  return {
    stage, sun: { colour: tone(c.sun), size: c.size, at: () => [sun.position.x, sun.position.y] },
    render(t) {
      for (const { g, y, order, k } of layers) if (order >= 0) g.position.y = y - 150 * k * (1 - settle(part(t, order * .07, order * .07 + .85)));
      for (const move of moving) move(t);
    },
  };
}
