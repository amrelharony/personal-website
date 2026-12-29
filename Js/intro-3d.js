// The intro: Cairo at this hour and in this weather, seen through the arch around Amr's portrait.
// The camera draws back through the arch, the things of the homepage gather around it, the sun
// becomes the backdrop of the portrait, and the arch comes to rest exactly where it stands on the page.
// Loaded by intro.js. Every picture follows from the time alone, so slow devices skip pictures and still end on time.
import {
  BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Path, PlaneGeometry,
  Shape, ShapeGeometry, SphereGeometry, TorusGeometry, Vector3,
} from './vendor/three-0.188.0/three.min.js';
import { EYE, SIZE, VIEW, arch, createScene } from './hero-scene-3d.js';
import { dice, makeCairo, mix, part, settle, smooth, spring } from './intro-cairo.js';
import { drawn } from './studio-3d.js';

// In seconds. pull: back through the arch. sun: it fills the arch. photo: Amr comes up. land: to the place on the page.
export const TIMES = { pull: [1.3, 2.8], sun: [3.85, 4.4], photo: [4.36, 5], land: [4.8, 5.75], fade: [5.5, 6] };
export const POSTER = 3.8;                 // The one picture for visitors who prefer no movement.
const CLOSE = 560, half = SIZE / 2, BACKDROP = '#f1c544';
const glide = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;

async function picture(src) { const image = new Image(); image.src = src; await image.decode(); return image; }

export async function createIntro(canvas, { hour, weather, sky, theme, compact, page }) {
  const [hero, photo] = await Promise.all([
    createScene(canvas, { compact, theme }),
    picture('/Assets/profile.jpg'),
  ]);
  const { renderer, scene, camera, key, items, hide, photoShade, wall } = hero.parts;
  const [humanAi, bilingual, agile2, agile, arabic, latin, coin, mic] = items, books = [bilingual, agile, humanAi, agile2];
  key.shadow.mapSize.setScalar(1024);
  hide.visible = false;

  const cairo = makeCairo({ hour, weather, sky, few: compact });
  scene.add(cairo.stage);

  // The wall of the page with the arch cut out of it. It has the colour of the page, so the page can appear around it.
  const plaster = new MeshBasicMaterial({ color: page, toneMapped: false }), behind = wall.position.z - .4, reach = 700;
  const opening = new Shape();
  opening.moveTo(-reach, -reach); opening.lineTo(reach, -reach); opening.lineTo(reach, reach); opening.lineTo(-reach, reach); opening.closePath();
  opening.holes.push(arch(half + 6, 14, Path));
  wall.geometry.dispose();
  wall.geometry = new ShapeGeometry(opening, 48);
  const board = (geometry, material, x, y, z) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); scene.add(m); return m; };
  board(wall.geometry, plaster, 0, 0, behind);
  for (const side of [-1, 1]) {
    board(new PlaneGeometry(6000, 9000), plaster, side * (reach + 2999), 0, behind - .2);
    board(new PlaneGeometry(reach * 2, 4000), plaster, 0, side * (reach + 1999), behind - .2);
  }
  // The shadow under the plinth ends where it ends on the page.
  board(new PlaneGeometry(reach * 2, 240), new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: drawn(2, 240, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, page.replace(/^rgba?\(([^)]+)\)$/, 'rgba($1, 0)')); g.addColorStop(.12, page); g.addColorStop(1, page); c.fillStyle = g; c.fillRect(0, 0, w, h);
  }) }), 0, -239 - 120, wall.position.z + .3).renderOrder = 1;
  // The arch throws a soft shadow on the view.
  const depth = new Mesh(new PlaneGeometry(400, 400), new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: drawn(256, 256, (c, w) => {
    const k = w / 400, out = w * 2;
    c.shadowColor = '#04191eb0'; c.shadowBlur = 24 * k; c.shadowOffsetX = out + 9 * k; c.shadowOffsetY = 13 * k;
    c.beginPath(); c.rect(-out - w, -w, w * 3, w * 3);
    arch(half + 6, 14).getPoints(40).forEach((p, i) => c[i ? 'lineTo' : 'moveTo']((p.x + 200) * k - out, (200 - p.y) * k));
    c.closePath(); c.fill('evenodd');
  }) }));
  depth.position.z = -54;
  depth.renderOrder = 2;
  scene.add(depth);

  // The sun when it comes forward, with a pale rim ahead of it, and then the portrait.
  const round = new Shape(); round.absarc(0, 0, 1, 0, Math.PI * 2, false);
  const rim = new Mesh(new ShapeGeometry(round, 48), new MeshBasicMaterial({ color: '#ffe9ae', toneMapped: false }));
  const dawn = new Mesh(rim.geometry, new MeshBasicMaterial({ toneMapped: false }));
  scene.add(rim, dawn);
  // While he comes up there is more backdrop above the photo. It runs from its first row into the plain colour.
  const OVER = 48, SIDE = 400, print = drawn(SIDE, SIDE + OVER, (c, w) => {
    const g = c.createLinearGradient(0, 0, 0, OVER);
    c.drawImage(photo, 0, 0, photo.naturalWidth, 1, 0, 0, w, OVER);
    g.addColorStop(.1, BACKDROP); g.addColorStop(1, BACKDROP + '00'); c.fillStyle = g; c.fillRect(0, 0, w, OVER);
    c.drawImage(photo, 0, OVER, w, w);
  });
  print.repeat.set(1 / SIZE, SIDE / (SIDE + OVER) / SIZE); print.offset.set(.5, 0);
  const portrait = new Mesh(new ShapeGeometry(arch(half, 15), 48), new MeshBasicMaterial({ map: print, transparent: true, toneMapped: false }));
  portrait.renderOrder = 3; photoShade.renderOrder = 4;
  scene.add(portrait);
  const shadeOf = photoShade.material.opacity, sunColour = new Color(cairo.sun.colour), backdrop = new Color(BACKDROP);

  // ── How the things of the homepage arrive ──
  const spot = new Vector3(), away = new Vector3(), way = new Vector3(), at = new Matrix4(), size = new Vector3(), turned = new Group(), random = dice(7);
  // Along a curve from a through b to c.
  const curve = (a, b, c, u) => spot.copy(a).multiplyScalar((1 - u) ** 2).addScaledVector(b, 2 * u * (1 - u)).addScaledVector(c, u * u);
  const home = item => new Vector3(...item.p);
  function put({ object, r, scale }, position, grown, [tilt, swing, roll] = [0, 0, 0]) {
    object.visible = grown > .002;
    object.position.copy(position);
    object.scale.setScalar(scale * Math.max(.002, grown));
    object.rotation.set(r[0] + tilt, r[1] + swing, r[2] + roll);
  }
  // Grows in its own place, a book from its feet.
  function grow(item, u) {
    const g = spring(u);
    away.set(item.p[0], item.p[1] - (item.float ? 0 : item.size * (1 - g)), item.p[2]);
    put(item, away, g, [0, (1 - settle(u)) * -1.6, 0]);
  }
  // Starts large in the middle and flies home.
  function fly(item, u, from, big, extra) {
    const k = smooth(u);
    way.set(mix(from.x, item.p[0], .5) * 1.15, Math.max(from.y, item.p[1]) + 46, mix(from.z, item.p[2], .4) + 40);
    put(item, curve(from, way, home(item), k), mix(big, 1, k), extra.map(v => v * (1 - k)));
  }

  const stories = {
    // The author: pages blow in from the Nile and become the four books.
    morning() {
      const each = compact ? 7 : 10, n = each * 4, sheets = new InstancedMesh(new BoxGeometry(34, 47, .5), new MeshStandardMaterial({ roughness: .9, map: drawn(64, 88, (c, w, h) => {
        c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); c.fillStyle = '#b9c4bb';
        for (let y = 14; y < h - 10; y += 7) c.fillRect(9, y, y % 5 ? w - 18 : w - 32, 2);
      }) }), n);
      sheets.castShadow = sheets.receiveShadow = true; sheets.frustumCulled = false;
      scene.add(sheets);
      const leaves = Array.from({ length: n }, (_, i) => {
        const book = books[i % 4], late = Math.floor(i / 4) * .065 + (i % 4) * .15, side = i % 2 ? 1 : -1;
        return { late, to: home(book), from: new Vector3(-150 + random() * 250, -20 + random() * 90, -430 + random() * 120), by: new Vector3(side * (70 + random() * 150), 60 + random() * 120, 190 + random() * 110),
                 spin: [(random() - .5) * 9, (random() - .5) * 11, (random() - .5) * 7], r: book.r };
      });
      return t => {
        leaves.forEach((leaf, i) => {
          const u = part(t, 1.45 + leaf.late, 2.75 + leaf.late), k = u * u * (3 - 2 * u), g = Math.min(1, u * 6) * (1 - smooth(part(u, .88, 1)));
          curve(leaf.from, leaf.by, leaf.to, k);
          turned.rotation.set(leaf.r[0] + leaf.spin[0] * (1 - k), leaf.r[1] + leaf.spin[1] * (1 - k), leaf.r[2] + leaf.spin[2] * (1 - k));
          sheets.setMatrixAt(i, at.compose(spot, turned.quaternion, size.setScalar(Math.max(.001, g))));
        });
        sheets.visible = t > 1.4 && t < 4;
        sheets.instanceMatrix.needsUpdate = true;
        books.forEach((book, i) => grow(book, part(t, 2.62 + i * .15, 3.2 + i * .15)));
        [arabic, latin, coin, mic].forEach((item, i) => grow(item, part(t, 3 + i * .12, 3.5 + i * .12)));
      };
    },
    // The speaker: a microphone comes up, and its sound makes everything else appear.
    midday() {
      const waves = Array.from({ length: 3 }, () => { const m = new Mesh(new TorusGeometry(1, .011, 8, 96), new MeshBasicMaterial({ color: theme === 'dark' ? '#e0b765' : '#c79a45', transparent: true, depthWrite: false, toneMapped: false })); m.position.set(0, 34, 58); scene.add(m); return m; });
      const low = new Vector3(20, -420, 230), up = new Vector3(0, -48, 190), others = [...books, latin, arabic, coin].map(item => ({ item, far: Math.hypot(item.p[0], item.p[1] - 34) }));
      return t => {
        const rise = spring(part(t, 1.75, 2.4)), back = part(t, 3.2, 3.85), beat = [2.42, 2.66, 2.9].reduce((sum, b) => sum + Math.sin(part(t, b - .06, b + .2) * Math.PI), 0);
        if (back) fly(mic, back, up, 2.3, [.1, .5, .12]);
        else put(mic, spot.copy(low).lerp(up, rise), t > 1.7 ? 2.3 + beat * .09 : 0, [.1, .5 + (1 - rise) * 2, .12]);
        waves.forEach((wave, i) => {
          const u = part(t, 2.42 + i * .24, 3.42 + i * .24);
          wave.visible = u > 0 && u < 1;
          wave.scale.setScalar(20 + settle(u) * 330);
          wave.material.opacity = .85 * (1 - u) ** 1.4;
        });
        for (const { item, far } of others) { const heard = 2.46 + far / 620; grow(item, part(t, heard, heard + .55)); }
      };
    },
    // The bilingual: two languages meet, and what they agree on has money on one side and code on the other.
    dusk() {
      const wide = compact ? .86 : 1, left = new Vector3(-86 * wide, 62, 150), right = new Vector3(88 * wide, 14, 150), middle = new Vector3(0, 30, 176), sunset = new Vector3(30, 14, -480), far = 560;
      const talk = (t, from) => Math.sin(part(t, from, from + .26) * Math.PI);
      return t => {
        const a = spring(part(t, 1.75, 2.35)), b = spring(part(t, 2.05, 2.65)), c = part(t, 2.5, 3.1), back = part(t, 3.2, 3.85);
        if (back) { fly(arabic, back, left, 1.9, [0, 0, 0]); fly(latin, back, right, 1.9, [0, 0, 0]); fly(coin, back, middle, 1.7, [0, Math.PI * 2, 0]); }
        else {
          put(arabic, spot.set(mix(-far, left.x, a), left.y, left.z), t > 1.7 ? 1.9 + talk(t, 2.32) * .22 : 0, [0, 0, (1 - a) * .5 + talk(t, 2.32) * .07]);
          put(latin, spot.set(mix(far, right.x, b), right.y, right.z), t > 2 ? 1.9 + talk(t, 2.66) * .22 : 0, [0, 0, (b - 1) * .5 - talk(t, 2.66) * .07]);
          put(coin, spot.copy(sunset).lerp(middle, smooth(c)), c ? mix(.5, 1.7, c) : 0, [0, Math.PI * (2 + 4 * (1 - settle(c))), 0]);
        }
        books.forEach((book, i) => grow(book, part(t, 2.85 + i * .11, 3.4 + i * .11)));
        grow(mic, part(t, 3.3, 3.85));
      };
    },
    // The mentor: lights leave the windows of the city, and where one lands something appears.
    night() {
      const goals = [bilingual, agile, humanAi, agile2, arabic, latin, coin, mic], n = goals.length + (compact ? 7 : 14);
      const orbs = new InstancedMesh(new SphereGeometry(4.2, 16, 12), new MeshBasicMaterial({ color: '#ffe3a0', toneMapped: false }), n);
      const glows = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: drawn(64, 64, (c, w) => {
        const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
        g.addColorStop(0, '#ffcf66d9'); g.addColorStop(.35, '#ffc65059'); g.addColorStop(1, '#ffc65000'); c.fillStyle = g; c.fillRect(0, 0, w, w);
      }) }), n);
      orbs.frustumCulled = glows.frustumCulled = false; glows.renderOrder = 5;
      scene.add(orbs, glows);
      const lights = Array.from({ length: n }, (_, i) => {
        const goal = goals[i], late = i * .062 + random() * .1, side = i % 2 ? 1 : -1;
        return { goal, late, p: random() * 6, from: new Vector3(-190 + random() * 380, -70 + random() * 40, -515), by: new Vector3(side * (20 + random() * 130), 110 + random() * 90, 60 + random() * 160),
                 to: goal ? home(goal) : new Vector3(side * (170 + random() * 210), 40 + random() * 170, 60 + random() * 120) };
      });
      return t => {
        lights.forEach((light, i) => {
          const u = part(t, .75 + light.late, 2.75 + light.late), k = u * u * (3 - 2 * u), g = Math.min(1, u * 8) * (1 - smooth(part(u, .9, 1)));
          curve(light.from, light.by, light.to, k);
          spot.x += Math.sin(t * 2.4 + light.p) * 7 * (1 - k); spot.y += Math.cos(t * 1.9 + light.p) * 5 * (1 - k);
          orbs.setMatrixAt(i, at.makeScale(g || .001, g || .001, g || .001).setPosition(spot));
          const wide = (g * (46 + 5 * Math.sin(t * 5 + light.p))) || .001;
          glows.setMatrixAt(i, at.makeScale(wide, wide, 1).setPosition(spot.x, spot.y, spot.z + 1));
          if (light.goal) grow(light.goal, part(t, 2.62 + light.late, 3.2 + light.late));
        });
        orbs.visible = glows.visible = t < 4.1;
        orbs.instanceMatrix.needsUpdate = glows.instanceMatrix.needsUpdate = true;
      };
    },
  };
  const story = stories[hour]();

  // ── Camera ──
  let W = 1, H = 1, stand = null, land = null, first = null;
  // stand and land are places of the arch in the window: the middle of the portrait and its width, in CSS pixels.
  function layout(width, height, ratio, places) {
    W = width; H = height; ({ stand, land } = places);
    hero.resize(W, H, ratio);
    // The largest view that fits inside the arch, with enough sky in it.
    let w = 330, top;
    do { w -= 2; top = Math.sqrt(164 ** 2 - (w / 2) ** 2) || 0; } while (w > 60 && (top < 92 || top - w * H / W < -160));
    first = { k: W / w, y: top - w * H / W / 2 };
  }
  function render(t) {
    const p = glide(part(t, ...TIMES.pull)), q = glide(part(t, ...TIMES.land));
    const k1 = stand.width / SIZE, k2 = land.width / SIZE, x1 = (W / 2 - stand.x) / k1, y1 = (stand.y - H / 2) / k1;
    // The middle of the window in units of the arch, and the pixels in one unit.
    let k = first.k * 1.05 ** (1 - settle(part(t, 0, 1.6))) * (k1 / first.k) ** p, x = mix(0, x1, p), y = mix(first.y, y1, p);
    if (q) {
      k = mix(k1, k2, q);
      x = (W / 2 - mix(stand.x, land.x, q)) / k; y = (mix(stand.y, land.y, q) - H / 2) / k;
    }
    const d = mix(CLOSE, VIEW, p), near = 90, n = near / d, cx = -34 * (1 - smooth(part(t, 0, 2.8))), cy = mix(first.y * .5 + 10, EYE, p), w = W / 2 / k, h = H / 2 / k;
    camera.position.set(cx, cy, d);
    camera.projectionMatrix.makePerspective((x - w - cx) * n, (x + w - cx) * n, (y + h - cy) * n, (y - h - cy) * n, near, 3200, camera.coordinateSystem);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    const shine = part(t, ...TIMES.sun), up = part(t, ...TIMES.photo);
    cairo.stage.visible = depth.visible = shine < 1;
    if (shine < 1) cairo.render(t);
    const [sx, sy] = cairo.sun.at(), nearer = (VIEW + 50) / VIEW, open = shine ** 2.2;
    dawn.visible = rim.visible = shine > 0 && up < 1;
    for (const [disc, z, r] of [[rim, -50.6, cairo.sun.size + open * 330], [dawn, -50, (cairo.sun.size + open * 280)]]) {
      disc.position.set(mix(sx, 0, open) * nearer, EYE + (mix(sy, -20, open) - EYE) * nearer, z);
      disc.scale.setScalar(r * nearer);
    }
    dawn.material.color.copy(sunColour).lerp(backdrop, smooth(part(shine, 0, .7)));
    portrait.visible = photoShade.visible = up > 0;
    portrait.material.opacity = smooth(part(up, 0, .16));
    print.offset.y = (.5 + 1.04 * (1 - settle(up))) * SIDE / (SIDE + OVER);
    photoShade.material.opacity = shadeOf * smooth(part(up, .3, 1));

    story(t);
    renderer.render(scene, camera);
  }

  return {
    layout, render,
    compile: () => renderer.compileAsync(scene, camera),
    dispose() { hero.dispose(); renderer.forceContextLoss(); },
  };
}
