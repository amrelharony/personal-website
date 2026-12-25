/* Amr in motion.
 *
 * Amr is a set of pictures, and each picture lies on a fine net that bends. All nets hang on the same joints: neck, waist,
 * shoulders, elbows, wrists, hips, knees and ankles. Springs move the joints from pose to pose, and every picture follows them.
 * So when he goes from standing into a jump, both pictures move together, and on the way one takes over from the other.
 * His face has a net of its own, with 369 knots: his eyes and his mouth flow from one of his faces to the next.
 *
 * The folder Assets/amr-natural holds
 *   core.webp, more.webp       legs, tops with and without arms, the left arm in 35 poses (the right one is the left one
 *                              mirrored), the head and eleven more faces
 *   whole-1.webp, whole-2.webp the poses of the whole body, such as the jump
 *   ways.webp                  his hands on their way up, open and down again, and how he gathers himself before a jump
 *   heads.webp, looks.webp     his head turned to the left, up, down and to the right, the sixteen heads in between, and closed
 *                              eyes for the turned ones
 *   things.webp                sixteen more arms and five more poses with what he holds, his headphones and his sunglasses
 *   quick.webp                 eight more arms, his crossed arms and six more faces, for his quickest answers
 *   pose.webp                  he leans in, kneels down, stands on tiptoe, or stands turned to one side
 *   calm.webp                  how he waits: his weight on one leg, a small turn, his hands joined or behind his back, his cuff
 *   walk.webp, skate.webp      how he walks, and how he goes by skateboard
 *   carry.webp                 the visitor carries him: picked up, swinging to both sides, falling, thrown, and back on his feet
 *   air.webp, wind.webp, drag.webp    how he flies and runs, how the page moves him, and how he pushes and pulls
 *   *-small.webp               the same in half the size, for the small figure. Only carry.webp has one size, see one in parts.json
 *   parts.json                 where everything is, the joints, the net of the head, and the reactions
 *
 *   await AmrParts.load({ fine: true })   true when he can move, false if the pictures or WebGL are missing.
 *                                         fine is the large size, and all: false leaves it at the first sheet
 *   AmrParts.has('hello'), .ready('hello')    true when this reaction exists, and when all its pictures or this sheet have arrived
 *   AmrParts.bring(['glide', 'walk'])     loads what these reactions or sheets need. Only the first five sheets come by themselves
 *   const amr = AmrParts.mount(host, { fine: true })      above: 640 leaves room over his head for the umbrella
 *   amr.play('hello')                     resolves to true at the end, or to false if something newer took over
 *   amr.play('wait', 4)                   a reaction that repeats ends after so many rounds. Without a number it goes on
 *   amr.hold(true), amr.hold(false)       he stays in the main pose, for as long as a finger rests on him
 *   amr.say('Hello there')                he speaks these letters, calmly, and moves calmly meanwhile. Returns how many ms it takes
 *   amr.look(x, y), amr.glanceAway()      eyes and head follow a point on the screen while he rests
 *   amr.beside(true)                      he stands to the left of a conversation: he turns to it when he rests, and never looks away from it
 *   amr.walk(-96, x => …)                 he walks this far on the page, here to the left. For every picture the page is told how
 *                                         far he is, and moves him there, so that his feet stay where he puts them. false if
 *                                         something else came first. Where he can't walk, see amr.walks, he is there at once.
 *                                         { board: true } takes his skateboard. With rolling he comes in on it, and with leaving
 *                                         he is on it at once
 *   amr.lean(x, y)                        he keeps his balance when the phone is tilted, both from -1 to 1
 *   amr.ride(speed)                       the page moves past him, in screens per second: he is lifted, pressed down, and lands
 *   amr.swing(.4)                         the visitor carries him: he hangs from his jacket, and how far his legs swing to the left, in
 *                                         radians. Without a number his feet are on the floor again
 *   amr.fly('fly-left', .5)               he flies as in this row of pictures, see reels in parts.json. .5 is half way. Without a name
 *                                         he does what the reaction says again
 *   amr.point(x, y)                       his finger follows a place on the screen while he points. Without a place it stops
 *   amr.nudge('nod', 1)                   one short movement on top of whatever he is doing
 *   amr.enlarge(1.3)                      the page shows him this much larger, so he is drawn sharper
 *   amr.partAt(x, y)                      'hair', 'face', 'hand', 'jacket' or 'shoes', or '' beside him
 *   amr.shown                             a promise: his first picture is there
 *   amr.rest(), amr.hush(), amr.destroy()
 *
 * A reaction is a list of steps, and a step lists only what changes:
 *   left:wave right:explain       a pose of an arm. 'hang' and, on the right, 'pocket' are the poses at rest
 *   pose:jump pose:write          a picture with both arms, or of the whole body. 'pose:none' brings him back
 *   arms:rest                     both arms and the body as at rest
 *   eyes:happy mouth:open         parts of the face. 'face' takes them away
 *   head:left                     his whole head turns: left, up, down, right, or a place in between, see turns in parts.json.
 *                                 'head:there' is where he was told to look last, or up. 'head:none' brings it back
 *   wear:phones wear:shades       what he has on. 'wear:none' takes it off
 *   tilt:4 yaw:.4 pitch:-.3       the head: degrees, then parts of a turn to his left and up
 *   gx:-1 gy:.5 brow:1            where the eyes look, and raised brows
 *   lean:2 twist:.5 sway:1 crouch:.4 rise:1 shrug:1 bow:1      how he stands. 'stand' takes these and the head back
 *   groove:1 stride:1 giggle:1 shiver:1 sleep:1 float:1         he dances, runs, laughs, shivers, sleeps, or hangs in the air
 *   fx:hearts                     something small around him, see EXTRAS
 *   nod:1 shake:2 hop:1 leap:60 wave:left beat:right clap:4      a short movement on top of everything else. For the page there are
 *                                 also notice:1 (he perks up), dip:1 (he feels a press) and tap:1 (his hand types)
 * pace: 'calm' lets a reaction run in real time, and with 'steady' only the way to its main pose is quick. See BRISK. */
(() => {
  'use strict';
  if (window.AmrParts) return;
  const FOLDER = new URL('/Assets/amr-natural/', document.baseURI);
  const VERSION = '15';                // raise this whenever a file in the folder changes: Assets are cached for a year
  const SHEETS = ['core', 'ways', 'more', 'whole-1', 'whole-2'];          // in this order they come. The others come when they are needed, see bring()
  // All places below are pixels of the pictures, which are 1024 x 1536. He stands in the middle, his soles at 1406.
  const VIEW = [-90, -12, 1206, 1446];  // the part to show: left, top, width, height. Wide enough for his arms in every reaction
  const AXIS = 513, FLOOR = 1406;
  const STAND = { tilt: 0, yaw: 0, pitch: 0, gx: 0, gy: 0, brow: 0, lean: 0, twist: 0, sway: 0, crouch: 0, rise: 0, shrug: 0, bow: 0, groove: 0, stride: 0, giggle: 0, shiver: 0, sleep: 0, float: 0 };
  const REST = { body: '', left: 'hang', right: 'pocket', eyes: '', mouth: '', head: '', wear: '', fx: '', ...STAND };
  const HANGS = [8, .32];              // how he swings while the visitor carries him
  const SPRINGS = {                    // how fast each of them follows, and how much it swings
    tilt: [9, .72], yaw: [9, .85], pitch: [10, .8], gx: [30, 1], gy: [30, 1], brow: [17, .9], lean: [7, .78], twist: [7, .8], sway: [3.6, 1], crouch: [15, .6], rise: [9, .8],
    shrug: [13, .7], bow: [8, .9], groove: [6, 1], stride: [9, 1], giggle: [9, 1], shiver: [9, 1], sleep: [3, 1], float: [6, .68],
  };
  // How fast his own clock goes: everything that takes him from one pose to the next runs on it. He answers quickly, he follows the
  // pointer a little less quickly, and what he does calmly he does in real time. LATER: how long the rest of a reaction takes, after its
  // main pose.
  // TALKING: while he speaks nothing goes faster than this. Quick hands and lips look hectic then.
  const BRISK = 2, AWAKE = 2, LATER = .74, TALKING = 1.2;
  const TURN = .245, NOD = .19;        // a whole turn of the head and a whole nod, in radians
  const FAR = .16;                     // how dark the arm and the leg are that are behind him while he walks
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Motion is off for everyone who wants less of it, and for those who switched him to still, see keepStill() in Js/amr-sprite.js.
  const quiet = () => reduced.matches || !!navigator.connection?.saveData || document.documentElement.classList.contains('amr-still');
  const file = name => new URL(name + '?v=' + VERSION, FOLDER).href;
  const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
  const ease = (from, to, x) => { const t = clamp((x - from) / (to - from)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const { sin, cos, PI, hypot, atan2, abs, sign } = Math;

  // The joints, and the bones between them: from, to, and how far each reaches to the side.
  const NECK = 0, WAIST = 1, PELVIS = 2, ARM = { left: 3, right: 7 }, LEG = { left: 11, right: 15 };
  const BONES = [[2, 1, 150], [1, 0, 160], [0, 3, 60], [0, 7, 60], [3, 4, 50], [4, 5, 50], [5, 6, 72], [7, 8, 50], [8, 9, 50], [9, 10, 72],
    [11, 12, 74], [12, 13, 58], [13, 14, 50], [15, 16, 74], [16, 17, 58], [17, 18, 50]];
  const HEAD = 16, BACK = 28, ROOTS = new Set([4, 7, 10, 13]);     // upper arms and thighs begin softly inside the body

  // ---------------------------------------------------------------- the pictures

  let data, nets, poses, frames, letters;
  const images = { small: {}, large: {} }, coming = {}, starts = {};
  const there = sheet => !!(images.small[sheet] || images.large[sheet]);

  function fetchSheet(size, name) {
    const one = data?.one.includes(name);             // this sheet has only one size
    if (one) size = 'small';
    return coming[size + name] ||= (async () => {
      const image = new Image();
      image.src = file(name + (size === 'small' && !one ? '-small' : '') + '.webp');
      await image.decode();
      images[size][name] = image;
      if (painter) painter.keep(size, name); else paint();
      for (const arrived of mounted) arrived();
      return true;
    })().catch(() => { delete coming[size + name]; return false; });
  }
  function load({ fine = false, all = true } = {}) {
    const size = fine ? 'large' : 'small';
    const start = starts[size] ||= (async () => {
      if (!(spare ||= painter ? null : context()) && !painter) throw 0;      // without WebGL there is no need for the pictures
      if (!data) {
        const answer = await (coming.data ||= fetch(file('parts.json')));
        if (!answer.ok) throw 0;
        const json = await (coming.json ||= answer.json());
        if (!data) prepare(json);
      }
      if (!await fetchSheet(size, 'core') || !paint()) throw 0;
      return true;
    })().catch(() => { delete starts[size]; delete coming.data; delete coming.json; return false; });
    if (all) start.then(async good => { for (const name of good ? SHEETS : []) if (!await fetchSheet(size, name)) break; });
    return start;
  }
  const has = name => !!data?.reactions[name];
  // The sheets with the pictures for a reaction.
  const needs = {};
  function sheetsOf(name) {
    if (needs[name]) return needs[name];
    const found = new Set();
    let state = REST;
    for (const [, words] of data.reactions[name].steps) {
      state = read(state, words)[0];
      const body = data.bodies[state.body], [lips] = data.mouths[state.mouth] || [];
      for (const picture of [body && (body.whole || body.top), data.arms[state.left], data.arms[state.right], data.faces[data.eyes[state.eyes]], data.faces[lips], data.turns[state.head], data.wear[state.wear]]) if (picture) found.add(picture.sheet);
    }
    return needs[name] = [...found];
  }
  // Are all pictures for this reaction here, or is this sheet? He plays it in any case, but with his arms at rest where one is missing.
  const ready = name => has(name) ? sheetsOf(name).every(there) : there(name);
  // Loads the pictures for these reactions, or whole sheets. Most of the new ones are for one place of the site only.
  function bring(names, fine = !images.small.core && !!images.large.core) {
    const sheets = new Set(data ? names.flatMap(name => has(name) ? sheetsOf(name) : data.sheets[name] ? [name] : []) : []);
    return Promise.all([...sheets].map(sheet => fetchSheet(fine ? 'large' : 'small', sheet)));
  }

  function prepare(json) {
    data = json;
    letters = Object.entries(json.speech).flatMap(([mouth, { of, ms }]) => of.split(' ').map(l => [l, mouth, ms])).sort((a, b) => b[0].length - a[0].length);
    const all = [], add = made => { all.push(made); return made; };
    nets = { legs: add(net(json.legs, 38)), arms: {}, bodies: {}, faces: {} }; poses = {}; frames = {};
    prepareHead(add);
    for (const [name, body] of Object.entries(json.bodies)) {
      const joints = body.points = points(body.joints), made = nets.bodies[name] = add(net(body.top || body.whole, body.top ? 28 : 23));
      const uses = BONES.map((_, i) => (i < 4 || i > 9 && !body.leg || body.arms.includes(i < 7 ? 'left' : 'right')) && !body.hidden?.includes(i));
      made.skin = skin(made.knots, joints, uses, body.front || [], body.whole && body.head, body.looks);
      if (body.leg) prepareWalk(made, body, add);
      if (body.thing) made.thing = held(made, body.thing);
      if (body.whole) {
        const [, , roll, size, hx, hy] = body.head, c = cos(roll) / size, d = sin(roll) / size, { bone, share } = made.skin;
        made.order = layers(made, body);
        made.back = Float32Array.from({ length: made.knots.length / 4 }, (_, i) => {
          const x = made.knots[i * 4] - hx, y = made.knots[i * 4 + 1] - hy;
          return bone[i * 3 + 2] === HEAD ? share[i * 3 + 2] * behindFace(x * c + y * d, y * c - x * d) : 0;
        });
      }
      if (body.hem) made.low = legs(made, body.hem);
      frames[name] = frame(body);
      for (const side of ['left', 'right']) if (body.arms.includes(side)) {
        const chain = body.joints[side === 'left' ? 'armL' : 'armR'].map(([x, y]) => [side === 'left' ? x : 2 * AXIS - x, y]);
        poses[name + ':' + side] = pose(chain, '', { like: body.like?.[side] || 'hang', first: body.late || POCKETS[name], ...body.reach?.[side] }, seat(chain[0], joints, side));
      }
    }
    const standing = json.bodies.free.points;
    nets.legs.skin = skin(nets.legs.knots, standing, BONES.map((_, i) => i < 2 || i > 9), []);
    nets.legs.thigh = Float32Array.from({ length: nets.legs.knots.length / 4 }, (_, i) => ease(1130, 1040, nets.legs.knots[i * 4 + 1]));
    for (const [name, arm] of Object.entries(json.arms)) {
      const p = poses[name] = pose(arm.joints, name, arm, seat(arm.joints[0], standing, 'left'));
      const cut = (place, part) => { const made = add(net(place, 17)); return Object.assign(made, { weights: weights(made.knots, p, arm.edge, part) }); };
      nets.arms[name] = cut(arm, arm.upper && 'fore');
      nets.arms[name].under = arm.upper && cut(arm.upper, 'upper');          // the upper arm behind the hand
    }
    nets.floor = add({ sheet: '', knots: Float32Array.of(-1, -1, -1, -1, 1, -1, 1, -1, -1, 1, -1, 1, 1, 1, 1, 1), order: [0, 1, 2, 2, 1, 3], first: 0 });
    let count = 0;
    for (const made of all) { made.first = count; count += made.order.length; }
    nets.order = new Uint16Array(count);
    for (const made of all) nets.order.set(made.order, made.first);
  }

  // He walks with one jacket and one leg for each direction. Both legs are the same picture, each on its own bones.
  function prepareWalk(made, { leg, points, joints: { armL: [[lx, ly]], armR: [[rx, ry]] } }, add) {
    made.leg = add(net(leg, 23));
    made.skins = Object.fromEntries(['left', 'right'].map(side => [side, skin(made.leg.knots, points, BONES.map((_, i) => side === 'left' ? i > 9 && i < 13 : i > 12), [])]));
    made.seats = { left: seat([lx, ly], points, 'left'), right: seat([2 * AXIS - rx, ry], points, 'right') };
  }

  // A net over one picture: where its knots are on the page and in the sheet.
  // cells, where the data has them: 0 where the picture is empty, 1 at its edge, and 2 inside.
  function net({ sheet, at: [u, v, wide, high], from: [x, y], scale, cells }, size) {
    const [long, tall] = data.sheets[sheet], width = wide / scale, height = high / scale;
    const across = Math.max(1, Math.round(width / size)), down = Math.max(1, Math.round(height / size));
    const knots = new Float32Array((across + 1) * (down + 1) * 4), solid = new Uint8Array(knots.length / 4), order = [];
    let k = 0;
    for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
      knots.set([x + width * i / across, y + height * j / down, (u + wide * i / across) / long, (v + high * j / down) / tall], k);
      k += 4;
      const cell = i < across && j < down ? cells?.[j * across + i] || '1' : '0';
      if (cell === '0') continue;
      const a = j * (across + 1) + i, b = a + across + 1;
      order.push(a, a + 1, b, b, a + 1, b + 1);
      if (cell === '2') for (const corner of [a, a + 1, b, b + 1]) solid[corner] = 1;
    }
    return { sheet, knots, order, solid, first: 0 };
  }

  function points({ spine: [neck, pelvis], armL, armR, legL, legR }) {
    const waist = [mix(pelvis[0], neck[0], .42), mix(pelvis[1], neck[1], .42)];
    return Float32Array.from([neck, waist, pelvis, ...armL, ...armR, ...legL, ...legR].flat());
  }
  // Which bones every knot follows: the three nearest, measured by how thick they are. A limb in front of the body goes first.
  function skin(knots, j, uses, front, head, looks) {
    const count = knots.length / 4, bone = new Uint8Array(count * 3), share = new Float32Array(count * 3), power = new Float32Array(16), line = head && ringOf(looks);
    for (let i = 0; i < count; i++) {
      const x = knots[i * 4], y = knots[i * 4 + 1];
      power.fill(0);
      BONES.forEach(([a, b, reach], k) => {
        if (!uses[k]) return;
        const ax = j[a * 2], ay = j[a * 2 + 1], bx = j[b * 2] - ax, by = j[b * 2 + 1] - ay;
        const along = ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1), t = clamp(along), far = hypot(x - ax - t * bx, y - ay - t * by) / reach;
        let w = 1 / ((far ** 4 + .008) * (1 + far ** 4));
        if (ROOTS.has(k)) w *= .02 + ease(-.15, .4, along);
        if (front.includes(k) && far < 1.2) w *= 16;
        power[k] = w;
      });
      let sum = 0, much = 0;
      if (head) {                                       // the head stays as it is, only a hand in front of it moves on its own
        const [, , roll, size, hx, hy] = head, c = cos(roll) / size, d = sin(roll) / size, u = (x - hx) * c + (y - hy) * d, v = (y - hy) * c - (x - hx) * d;
        const far = outside(line, u, v), free = v < 60 && [4, 5, 6, 7, 8, 9].every(k => power[k] < .55);
        much = front.some(k => power[k] > 60) ? 0 : 1 - (free ? ease(26, 50, far) : ease(-13, -2, far));
      }
      for (let n = 0; n < 3; n++) {
        if (n === 2 && much) { bone[i * 3 + n] = HEAD; break; }
        let best = 0;
        for (let k = 1; k < 16; k++) if (power[k] > power[best]) best = k;
        bone[i * 3 + n] = best;
        sum += share[i * 3 + n] = power[best];
        power[best] = 0;
      }
      for (let n = 0; n < 3; n++) share[i * 3 + n] *= (1 - much) / sum;
      if (much) share[i * 3 + 2] = much;
    }
    return { bone, share };
  }

  // What he holds over his head, inside of this line, moves with his left hand alone.
  function held({ knots, skin: { bone, share } }, line) {
    return Uint8Array.from({ length: knots.length / 4 }, (_, i) => {
      if (!within(line, knots[i * 4], knots[i * 4 + 1])) return 0;
      bone[i * 3] = 6;
      share.set([1, 0, 0], i * 3);
      return 1;
    });
  }
  const within = (line, x, y) => line.reduce((inner, [bx, by], i) => { const [ax, ay] = line.at(i - 1); return ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax ? !inner : inner; }, false);

  // Which part of a net is drawn first, for when limbs cross: a leg behind the other one, then the body, the head and what is in front.
  function layers({ order, skin: { bone, share } }, { rear = [], front = [] }) {
    const cells = [];
    for (let i = 0; i < order.length; i += 6) {
      const power = new Float32Array(HEAD + 1);
      for (const k of [0, 1, 2, 5]) for (let n = order[i + k] * 3, end = n + 3; n < end; n++) power[bone[n]] += share[n];
      const most = power.indexOf(Math.max(...power));
      cells.push([rear.includes(most) ? 0 : most === HEAD ? 2 : front.includes(most) ? 3 : 1, order.slice(i, i + 6)]);
    }
    return cells.sort((a, b) => a[0] - b[0]).flatMap(cell => cell[1]);
  }
  // How far each knot belongs to the legs: below the hem of the jacket, and not to an arm.
  function legs({ knots, skin: { bone, share } }, hem) {
    return Float32Array.from({ length: knots.length / 4 }, (_, i) => {
      const x = knots[i * 4], k = clamp(hem.findIndex(p => p[0] > x), 1, hem.length - 1), [ax, ay] = hem[k - 1], [bx, by] = hem[k];
      let arm = 0;
      for (let n = i * 3; n < i * 3 + 3; n++) if (bone[n] > 3 && bone[n] < 10) arm += share[n];
      return ease(14, 34, knots[i * 4 + 1] - mix(ay, by, clamp((x - ax) / (bx - ax)))) * (1 - ease(.3, .6, arm));
    });
  }

  // The ring around his head, seen from its middle, on the head that looks there: turned heads reach farther to the back.
  function ringOf(looks) {
    const { middle: [mx, my], ring: [first, last] } = data.head, line = Array.from({ length: last - first + 1 }, () => [-mx, -my]);
    for (const [name, share] of looks ? around(...looks, true) : [['', 1]]) line.forEach((at, i) => { at[0] += share * nets.turns[name].own[i * 2]; at[1] += share * nets.turns[name].own[i * 2 + 1]; });
    return line;
  }
  // How far a point lies outside of that ring. Inside it is less than nothing.
  function outside(line, u, v) {
    if (abs(u) > 270 || v < -330 || v > 200) return 99;
    let near = 1e9, inner = false;
    for (let i = 0, k = line.length - 1; i < line.length; k = i++) {
      const [ax, ay] = line[k], [bx, by] = line[i], dx = bx - ax, dy = by - ay;
      const t = clamp(((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy));
      near = Math.min(near, hypot(u - ax - t * dx, v - ay - t * dy));
      if (ay > v !== by > v && u < dx * (v - ay) / dy + ax) inner = !inner;
    }
    return inner ? -near : near;
  }

  // Where a shoulder sits, seen from the neck: along the back and to the side. For the right one everything is mirrored.
  function seat([x, y], j, side) {
    const nx = side === 'left' ? j[0] : 2 * AXIS - j[0], ux = (j[0] - j[2]) * (side === 'left' ? 1 : -1), uy = j[1] - j[3], long = hypot(ux, uy);
    const dx = x - nx, dy = y - j[1];
    return [(dx * ux + dy * uy) / long, (-dx * uy + dy * ux) / long];
  }
  // The lengths and angles of an arm from its joints. The angles go on counting where the arm swings outwards,
  // so that a hand on its way up takes the way beside the body, and a hand on its way to the chest the one in front of it.
  // lift: so much higher than with an arm that hangs is the shoulder of the jacket, and inward: so much nearer to the neck.
  function pose([shoulder, elbow, wrist, tip], arm, { out, late, touch, level, near = .24, comes, goes = 1, like = arm, first = arm, lift, inward }, place) {
    const upper = atan2(elbow[1] - shoulder[1], elbow[0] - shoulder[0]);
    const fore = atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]), hand = atan2(tip[1] - wrist[1], tip[0] - wrist[0]);
    const turn = 2 * PI, raised = out && fore < 1 ? fore + turn : fore;
    return {
      arm, like, first, late, touch, level, near, comes: comes ?? (arm || raised < 1.6 ? .4 : .6), goes, shoulder, elbow, wrist, tip, seat: place, lift, inward,
      upper: upper < -PI / 2 ? upper + turn : upper, fore: raised, hand: ((hand - fore + 3 * PI) % turn) - PI,
      upperLong: hypot(elbow[0] - shoulder[0], elbow[1] - shoulder[1]), foreLong: hypot(wrist[0] - elbow[0], wrist[1] - elbow[1]), handLong: hypot(tip[0] - wrist[0], tip[1] - wrist[1]),
    };
  }
  // How far every knot of an arm belongs to the forearm, to the hand, and how firmly the sleeve sits on the shoulder.
  function weights(knots, p, edge, part) {
    const { shoulder: s, elbow: e, wrist: w, tip } = p, result = new Float32Array(knots.length / 4 * 3);
    const line = (a, b) => { const long = hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / long, (b[1] - a[1]) / long]; };
    const upper = line(s, e), fore = line(e, w), hand = line(w, tip);
    const middle = (a, b) => { const long = hypot(a[0] + b[0], a[1] + b[1]) || 1; return [(a[0] + b[0]) / long, (a[1] + b[1]) / long]; };
    const bend = middle(upper, fore), turn = middle(fore, hand);
    // Where the forearm lies over the upper arm, its edge parts the two. Else the line that halves the angle of the elbow does, softly.
    const least = edge ? 5.5 : 25, from = (x, y, [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)); return hypot(x - ax - t * dx, y - ay - t * dy); };
    edge ||= [[e[0] - bend[1] * 320, e[1] + bend[0] * 320], [e[0] + bend[1] * 320, e[1] - bend[0] * 320]];
    for (let i = 0, j = 0; i < knots.length; i += 4, j += 3) {
      const x = knots[i], y = knots[i + 1];
      let near = 1e9, side = 0;
      for (let k = 1; k < edge.length; k++) {
        const [ax, ay] = edge[k - 1], [bx, by] = edge[k], dx = bx - ax, dy = by - ay;
        const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)), away = hypot(x - ax - t * dx, y - ay - t * dy);
        if (away < near) { near = away; side = sign(dx * (y - ay) - dy * (x - ax)); }
      }
      const soft = clamp(41 - hypot(x - e[0], y - e[1]) * .5, least, 33);
      const past = (x - w[0]) * turn[0] + (y - w[1]) * turn[1], fingers = past > 0 && from(x, y, w, tip) < from(x, y, s, e) * .7;
      result[j] = part ? Number(part === 'fore') : fingers ? 1 : ease(-soft, soft, near * side);
      result[j + 1] = ease(-11, 13, past) * (result[j] > .5 ? 1 : 0);
      result[j + 2] = ease(-20, 60, (x - s[0]) * upper[0] + (y - s[1]) * upper[1]);
    }
    return result;
  }

  // What carries him, as 30 numbers that springs can follow: the place of the pelvis, angle and length of the back, the hips seen
  // from the pelvis, knees, ankles and toes, the head seen from the neck, which feet stand on the floor, and how far the back of
  // the head has moved behind the face, because more of his hair can be seen when he bends his head.
  const PACE = [[10.5, .86], [10.5, .86], [10, .84], [12, .95], ...Array(4).fill([11, 1]), ...Array(4).fill([11.5, .86]), ...Array(4).fill([12.5, .92]), ...Array(4).fill([13, .88]),
    [10, .84], [10, .84], [9.5, .76], [9, 1], [9, .85], [10, .85], [12, 1], [12, 1], [11, 1], [11, 1]];
  function frame({ points: j, head, feet = 'LR', back = [0, 0] }) {
    const at = i => [j[i * 2], j[i * 2 + 1]], [nx, ny] = at(NECK), [px, py] = at(PELVIS), away = i => { const [x, y] = at(i); return [x - px, y - py]; };
    const [yaw, pitch, roll, size, hx, hy] = head || [0, 0, 0, 1, ...data.head.middle];
    return [px, py, atan2(nx - px, py - ny), hypot(nx - px, ny - py), ...away(LEG.left), ...away(LEG.right), ...at(LEG.left + 1), ...at(LEG.right + 1),
      ...at(LEG.left + 2), ...at(LEG.right + 2), ...at(LEG.left + 3), ...at(LEG.right + 3), hx - nx, hy - ny, roll, size, yaw, pitch, Number(feet.includes('L')), Number(feet.includes('R')), ...back];
  }

  // The net of the head. Every face knows how far its knots lie from those of the first one, looking straight ahead.
  function prepareHead(add) {
    const { head } = data, count = head.knots.length / 3, [mx, my] = head.middle;
    const mask = list => Float32Array.from(list, v => v / 100), picked = list => { const m = new Float32Array(count); for (const i of list) m[i] = 1; return m; };
    const own = nets.head = { base: Float32Array.from(head.knots), flat: Float32Array.from(head.flat), eyes: mask(head.eyes), mouth: mask(head.mouth), low: mask(head.low), high: mask(head.high), brows: mask(head.brows), lids: picked(head.lids), iris: picked(head.iris), upper: picked(head.upper) };
    own.blink = own.eyes.map((v, i) => v * own.lids[i]);
    own.back = own.flat.map((_, i) => behindFace(own.base[i * 3] - mx, own.base[i * 3 + 1] - my));
    const lay = ({ sheet, at: [u, v], from: [x, y], scale }, [yaw, pitch], moved) => {
      const [long, tall] = data.sheets[sheet], knots = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) {
        turned(own.base[i * 3] + (moved ? moved[i * 2] : 0) - mx, own.base[i * 3 + 1] + (moved ? moved[i * 2 + 1] : 0) - my, own.base[i * 3 + 2], yaw, pitch);
        knots[i * 4 + 2] = (u + (spot.x + mx - x) * scale) / long;
        knots[i * 4 + 3] = (v + (spot.y + my - y) * scale) / tall;
      }
      return { sheet, knots, order: head.order, first: 0 };
    };
    own.net = add(lay(head, [0, 0]));
    for (const thing of [...Object.values(data.faces), ...Object.values(data.bodies)]) if (thing.moved) thing.moved = Float32Array.from({ length: count * 2 }, (_, i) => (thing.moved[i] || 0) / (thing.looks ? 1 : 2));
    for (const [name, face] of Object.entries(data.faces)) {
      const made = nets.faces[name] = add(lay(face, face.turn, face.moved)), [long, tall] = data.sheets[face.sheet], [u, v, w, h] = face.at;
      for (const mask of ['eyes', 'mouth']) made[mask] = own[mask].map((v, i) => face.weak?.includes(i) ? 0 : v);      // not where that head was turned away
      // the picture of a face shows only the part that is used, so the other knots stay at its edge
      for (let i = 0; i < count; i++) { made.knots[i * 4 + 2] = clamp(made.knots[i * 4 + 2], (u + 1) / long, (u + w - 1) / long); made.knots[i * 4 + 3] = clamp(made.knots[i * 4 + 3], (v + 1) / tall, (v + h - 1) / tall); }
    }
    prepareTurns(add);
  }
  // His other heads are the same net on other pictures. moved: how far the knots of his face go. own: where the ring and the hair lie on
  // that picture, and reach: how far the hair reaches on the way to the ring. With each of these heads comes its neck, which holds on to
  // the head above and to the collar below.
  function prepareTurns(add) {
    const { head, turns, wear, plane, blinks } = data, count = head.knots.length / 3, [first, last] = head.ring, ring = last - first + 1, own = nets.head, { oval } = head;
    const at = (k, i) => own.base[i * 3 + k], nearest = i => oval.map((o, k) => [hypot(at(0, i) - at(0, o), at(1, i) - at(1, o)), k]).sort((a, b) => a[0] - b[0])[0][1];
    const circle = Array.from({ length: ring }, (_, i) => first + i);
    // The knots of the net, for a picture on which knot i lies at place(i, 0), place(i, 1).
    const onPicture = ({ at: [u, v], from: [x, y], scale, sheet }, place) => {
      const [long, tall] = data.sheets[sheet], knots = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) { knots[i * 4 + 2] = (u + (place(i, 0) - x) * scale) / long; knots[i * 4 + 3] = (v + (place(i, 1) - y) * scale) / tall; }
      return knots;
    };
    own.chin = oval.filter(i => at(1, i) > 430);
    own.near = circle.map(nearest);                                                  // the knot of the outline next to each knot of the ring
    own.hair = circle.filter(i => at(1, i) < 330).map(i => i - first);
    own.jaw = Float32Array.from(circle, i => ease(400, 440, at(1, i)));             // along the jaw the ring goes with the outline
    own.most = Float32Array.from(circle, i => at(1, i) < 310 ? 1.5 : 1.12);         // so far the hair may be drawn out
    nets.turns = {}; nets.wear = {}; nets.blinks = {};
    for (const [name, turn] of [['', { place: [0, 0], moved: [], own: Array.from({ length: (count - first) * 2 }, (_, i) => 2 * at(i % 2, first + (i >> 1))), reach: head.reach }], ...Object.entries(turns)]) {
      const moved = Float32Array.from({ length: first * 2 }, (_, i) => turn.moved[i] || 0), mine = Float32Array.from(turn.own, v => v / 2);
      const way = Float32Array.from({ length: ring * 2 }, (_, i) => { const o = oval[own.near[i >> 1]]; return mine[i] - at(i % 2, o) - moved[o * 2 + i % 2]; });
      // Close to the outline of his face a picture goes along with it, see edges(): which knots do that, with which knot of the outline, and how much.
      const drawn = (i, k) => at(k, i) + moved[i * 2 + k], edge = [];
      if (name) for (let i = 0; i < first; i++) {
        const [near, k] = oval.map((o, k) => [hypot(drawn(i, 0) - drawn(o, 0), drawn(i, 1) - drawn(o, 1)), k]).sort((a, b) => a[0] - b[0])[0], much = 1 - ease(9, 46, near);
        if (near && much > .01) edge.push([i, k, much]);
      }
      // shut: the same with closed eyes.
      const shut = moved.slice();
      head.lids.forEach((i, n) => { for (const k of [0, 1]) shut[i * 2 + k] = name ? turn.shut[n * 2 + k] : data.faces.doze.moved[i * 2 + k]; });
      const made = { moved, shut, own: mine, way, edge, reach: Float32Array.from(turn.reach, v => v / 100), late: turn.late || 0 };
      if (!name) { nets.turns[''] = Object.assign(own.net, made); continue; }
      const knots = onPicture(turn, (i, k) => i < first ? at(k, i) + moved[i * 2 + k] : mine[(i - first) * 2 + k]);
      const neck = add(net(turn.neck, 17)), { jaw, collar } = turn.neck, places = Array.from({ length: neck.knots.length / 4 }, (_, i) => neck.knots.slice(i * 4, i * 4 + 2));
      const height = (line, x) => { const k = clamp(line.findIndex(p => p[0] > x), 1, line.length - 1), [ax, ay] = line[k - 1], [bx, by] = line[k]; return mix(ay, by, clamp((x - ax) / (bx - ax))); };
      neck.holds = Float32Array.from(places, ([x, y]) => clamp((height(collar, x) - y) / (height(collar, x) - height(jaw, x))));
      // The two knots of the jaw over each of its knots, and how far it is from one to the other.
      const under = oval.filter(i => at(1, i) > 400).map(i => [i, at(0, i) + moved[i * 2]]).sort((a, b) => a[1] - b[1]);
      neck.over = places.map(([x]) => { const k = clamp(under.findIndex(p => p[1] > x), 1, under.length - 1), [a, from] = under[k - 1], [b, to] = under[k]; return [a, b, clamp((x - from) / (to - from))]; });
      nets.turns[name] = Object.assign(add({ sheet: turn.sheet, knots, order: head.order, first: 0 }), made, { neck, blink: turn.blink });
    }
    // The same net on the pictures with closed eyes. Only the knots around his eyes are shown.
    for (const [name, closed] of Object.entries(blinks)) nets.blinks[name] = add({ sheet: closed.sheet, order: head.order, first: 0, knots: onPicture(closed, (i, k) => i < first ? at(k, i) + (closed.moved[i * 2 + k] || 0) : at(k, i)) });
    // In each triangle, how the shares of its corners follow from the place.
    corners = plane.map(names => {
      const places = names.map(name => name ? turns[name].place : [0, 0]);
      return { names, parts: places.map((_, i) => { const [[ax, ay], [bx, by], [cx, cy]] = [places[i], places[(i + 1) % 3], places[(i + 2) % 3]], all = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); return [(by - cy) / all, (cx - bx) / all, (bx * cy - cx * by) / all]; }) };
    });
    // A whole picture whose head looks like one of these has only the small rest written down.
    for (const { looks, moved } of Object.values(data.bodies)) if (looks) for (const [name, share] of around(...looks, true)) nets.turns[name].moved.forEach((v, i) => { moved[i] += share * v; });
    for (const [name, thing] of Object.entries(wear)) nets.wear[name] = add(net(thing, 23));
  }
  // His twenty-one heads lie on a plane: how far he looks to the side, from -1 to 1, and from -1, up, to 1, down. The first one lies in
  // the middle, and it stands in for those that have not arrived yet. The plane is laid out in triangles with a head at every corner. In
  // between he is a mixture of the three heads around that point: which ones, and how much of each.
  let corners;
  function around(x, y, all) {
    const side = clamp(x, -1, 1), high = clamp(y, -1, 1), found = new Map();
    let best, most = -1e9;
    for (const { names, parts } of corners) {
      const shares = parts.map(([a, b, c]) => a * side + b * high + c), least = Math.min(...shares);
      if (least > most) { most = least; best = [names, shares]; }
    }
    best[0].forEach((head, i) => {
      const share = Math.min(1, best[1][i]), name = head && (all || there(data.turns[head].sheet)) ? head : '';
      if (share > .001) found.set(name, (found.get(name) || 0) + share);
    });
    return found;
  }
  // The part of the plane where the first head, the one that can speak and show faces, is the nearest one.
  function ahead([x, y]) {
    const step = .1 / Math.max(.1, hypot(x, y)), less = Math.min(1, .46 * step / (1 - (around(x * step, y * step, true).get('') || 0) || 1e-6));
    return [x * less, y * less];
  }
  // How much a knot belongs to the back of the head, to hair and ears.
  const behindFace = (x, y) => ease(.6, 1, hypot(x / 160, (y + 50) / 215)) * ease(110, 40, y);
  // A knot of the head after a turn to the side and a nod. z is how far it comes out towards us.
  function turned(x, y, z, yaw, pitch) {
    const c = cos(yaw), s = sin(yaw), deep = z * c - x * s;
    spot.x = x * c + z * s;
    spot.y = y * cos(pitch) - deep * sin(pitch);
  }
  const spot = { x: 0, y: 0 };

  // ---------------------------------------------------------------- the painter: one hidden WebGL canvas for every Amr on the page

  let painter, spare, nextTry = 0;
  const ON_FLOOR = -1, ON_HIM = -2;      // a round shadow on the floor, and one that falls only on him, under his chin
  function context() {
    const canvas = document.createElement('canvas'), wish = { alpha: true, antialias: false, depth: false, stencil: false };
    return canvas.getContext('webgl2', wish) || canvas.getContext('webgl', wish);
  }
  function paint() {
    if (painter || !nets || performance.now() < nextTry) return painter;
    nextTry = performance.now() + 2000;
    const gl = spare || context(), canvas = gl?.canvas;
    spare = null;
    if (!gl) return;
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, `
      attribute vec4 knot; attribute float much; uniform vec4 view, lift; varying vec3 at;
      void main() { at = vec3(knot.zw, much); gl_Position = vec4((knot.xy * lift.xy + lift.zw - view.xy) * view.zw + vec2(-1., 1.), 0., 1.); }`],
    [gl.FRAGMENT_SHADER, `
      precision highp float; uniform sampler2D sheet; uniform vec2 size; uniform float strength, shadow; varying vec3 at;
      void main() {
        if (shadow == 0.) { gl_FragColor = texture2D(sheet, at.xy, -.5) * strength * at.z; return; }
        if (shadow < 0.) {
          float far = dot(at.xy, at.xy);
          gl_FragColor = shadow < -1. ? vec4(0., 0., 0., strength * (1. - smoothstep(.5, 1., far))) : vec4(.05, .1, .08, 1.) * strength * exp(-3.2 * far) * (1. - smoothstep(.6, 1., far));
          return;
        }
        float dark = 0.; vec2 far = 4. / size;
        for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) dark += texture2D(sheet, at.xy + far * vec2(float(i), float(j)), 2.).a;
        gl_FragColor = vec4(0., 0., 0., dark / 9. * shadow * strength);
      }`]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    const place = Object.fromEntries(['view', 'lift', 'size', 'strength', 'shadow'].map(name => [name, gl.getUniformLocation(program, name)]));
    const textures = { small: {}, large: {} }, even = n => (n & (n - 1)) === 0;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, nets.order, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    const knot = gl.getAttribLocation(program, 'knot'), much = gl.getAttribLocation(program, 'much');
    gl.enableVertexAttribArray(knot);
    gl.enableVertexAttribArray(much);
    gl.enable(gl.BLEND);
    canvas.addEventListener('webglcontextlost', () => { painter = undefined; });      // the next picture starts on a new canvas
    let knots = new Float32Array(5 * 8192), used = 0, calls = [], loose = new Uint16Array(8192), torn = 0;
    const wholeNets = gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING), tornNets = gl.createBuffer();
    const keep = (size, name) => {
      const image = images[size][name], { width, height } = image;
      gl.bindTexture(gl.TEXTURE_2D, textures[size][name] = gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      const small = gl.texStorage2D || even(width) && even(height);
      if (small) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, small ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };
    painter = {
      keep,
      // Every knot of the net goes where move(x, y, number) puts it, and move leaves the place in spot. mask makes it weaker there.
      // With tear, what would be pulled apart between two limbs is left out.
      put(made, move, strength = 1, shadow = 0, mask, tear) {
        if (strength <= .002) return;
        const { knots: from } = made, start = used, count = from.length / 4;
        if (used + count * 5 > knots.length) { const more = new Float32Array(knots.length * 2 + count * 5); more.set(knots); knots = more; }
        for (let i = 0, k = 0; k < count; i += 4, k++) {
          move(from[i], from[i + 1], k);
          knots[used++] = spot.x; knots[used++] = spot.y; knots[used++] = from[i + 2]; knots[used++] = from[i + 3]; knots[used++] = mask ? mask[k] : 1;
        }
        let first = -1, long = 0;
        if (tear) {
          const { order, solid } = made, cell = (from[4] - from[0]) ** 2, far = (a, b) => ((knots[start + a * 5] - knots[start + b * 5]) ** 2 + (knots[start + a * 5 + 1] - knots[start + b * 5 + 1]) ** 2) / cell;
          if (torn + order.length > loose.length) { const more = new Uint16Array(loose.length * 2 + order.length); more.set(loose); loose = more; }
          first = torn;
          for (let i = 0; i < order.length; i += 6) {
            const a = order[i], b = order[i + 1], c = order[i + 2], d = order[i + 5];
            const pull = Math.max(far(a, b), far(a, c), far(b, d), far(c, d), far(b, c) / 2);
            // Right through him the edges of such a gap are soft.
            if (pull > 4.6 && solid[a] && solid[b] && solid[c] && solid[d]) { const left = clamp((5.3 - pull) / .7); for (const k of [a, b, c, d]) knots[start + k * 5 + 4] = Math.min(knots[start + k * 5 + 4], left); }
            if (pull < 5.3) for (let k = 0; k < 6; k++) loose[torn++] = order[i + k];
          }
          long = torn - first;
        }
        calls.push([made, start, strength, shadow, first, long]);
      },
      show(context, [left, top, width, height], wide, high, fine, { hop, stretch }) {
        if (canvas.width < wide || canvas.height < high) { canvas.width = Math.max(canvas.width, wide); canvas.height = Math.max(canvas.height, high); }
        gl.viewport(0, canvas.height - high, wide, high);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform4f(place.view, left, top, 2 / width, -2 / height);
        gl.bufferData(gl.ARRAY_BUFFER, knots.subarray(0, used), gl.DYNAMIC_DRAW);
        if (torn) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, tornNets); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, loose.subarray(0, torn), gl.DYNAMIC_DRAW); }
        const across = 1 - stretch * .5, up = 1 + stretch;
        for (const [made, start, strength, shadow, first, long] of calls) {
          const size = fine && textures.large[made.sheet] || !textures.small[made.sheet] ? 'large' : 'small', texture = textures[size][made.sheet];
          if (!texture && shadow >= 0) continue;
          if (texture) { gl.bindTexture(gl.TEXTURE_2D, texture); gl.uniform2f(place.size, images[size][made.sheet].width, images[size][made.sheet].height); }
          if (shadow === ON_FLOOR) gl.uniform4f(place.lift, 1, 1, 0, 0); else gl.uniform4f(place.lift, across, up, AXIS * (1 - across), FLOOR * (1 - up) - hop);
          gl.uniform1f(place.strength, strength);
          gl.uniform1f(place.shadow, shadow);
          gl.blendFunc(shadow > 0 || shadow === ON_HIM ? gl.DST_ALPHA : gl.ONE, gl.ONE_MINUS_SRC_ALPHA);      // a shadow falls only on what is there
          gl.vertexAttribPointer(knot, 4, gl.FLOAT, false, 20, start * 4);
          gl.vertexAttribPointer(much, 1, gl.FLOAT, false, 20, start * 4 + 16);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, first < 0 ? wholeNets : tornNets);
          gl.drawElements(gl.TRIANGLES, first < 0 ? made.order.length : long, gl.UNSIGNED_SHORT, (first < 0 ? made.first : first) * 2);
        }
        used = torn = 0;
        calls = [];
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, wide, high);
        context.drawImage(canvas, 0, 0, wide, high, 0, 0, wide, high);
      },
    };
    for (const size of ['small', 'large']) for (const name of Object.keys(images[size])) keep(size, name);
    return painter;
  }

  // ---------------------------------------------------------------- how he stands and moves

  const spring = (x, [speed, damping]) => ({ x, v: 0, speed, damping });
  function follow(s, to, dt) {
    s.v += ((to - s.x) * s.speed * s.speed - 2 * s.damping * s.speed * s.v) * dt;
    s.x += s.v * dt;
  }
  const lifted = { x: 0, y: 0 };

  // One matrix for each bone, from where it was drawn to where it is now. The chest gets a little wider with every breath.
  function bones(from, to, headFrom, headTo, wider) {
    const m = new Float32Array(17 * 6);
    BONES.forEach(([a, b], k) => {
      const ax = from[a * 2], ay = from[a * 2 + 1], bx = to[a * 2], by = to[a * 2 + 1];
      let ux = from[b * 2] - ax, uy = from[b * 2 + 1] - ay, vx = to[b * 2] - bx, vy = to[b * 2 + 1] - by;
      const long = hypot(ux, uy) || 1, now = hypot(vx, vy) || 1, along = clamp(now / long, .4, 2.4), wide = k < 2 ? wider : 1;
      ux /= long; uy /= long; vx /= now; vy /= now;
      const p = along * vx * ux + wide * vy * uy, q = along * vx * uy - wide * vy * ux, r = along * vy * ux - wide * vx * uy, s = along * vy * uy + wide * vx * ux;
      m.set([p, q, r, s, bx - p * ax - q * ay, by - r * ax - s * ay], k * 6);
    });
    if (headFrom) {
      const [, , roll, size, x, y] = headFrom, grow = headTo.size / size, c = cos(headTo.roll - roll) * grow, s = sin(headTo.roll - roll) * grow;
      m.set([c, -s, s, c, headTo.x - c * x + s * y, headTo.y - s * x - c * y], HEAD * 6);
    }
    return m;
  }
  const flow = ({ bone, share }, m, twist = 0) => (x, y, i) => {
    if (twist) x += twist * Math.max(0, 1 - ((x - AXIS) / 158) ** 2) * ease(1070, 715, y);
    let X = 0, Y = 0;
    for (let n = i * 3; n < i * 3 + 3; n++) {
      const w = share[n];
      if (!w) continue;
      const k = bone[n] * 6;
      X += w * (m[k] * x + m[k + 1] * y + m[k + 4]); Y += w * (m[k + 2] * x + m[k + 3] * y + m[k + 5]);
    }
    spot.x = X; spot.y = Y;
  };

  // The arm as it was drawn in pose p, moved to where its joints are now. See weights().
  function reach(a, p, weight, mirrored) {
    const turn = 2 * PI, upper = a.upper.x - p.upper, away = a.fore.x - p.fore, fore = away - turn * Math.round(away / turn), bend = p.level ? 1.2 : .5, hand = fore + clamp(a.hand.x - p.hand, -bend, bend);
    const ux = cos(p.upper), uy = sin(p.upper), fx = cos(p.fore), fy = sin(p.fore);
    const longer = a.upperLong.x / p.upperLong - 1, further = a.foreLong.now / p.foreLong - 1;
    const [sx, sy] = p.shoulder, [ex, ey] = p.elbow, [wx, wy] = p.wrist;
    return (x, y, i) => {
      const f = weight[i * 3], h = weight[i * 3 + 1];
      let from, dx, dy, angle;
      if (h) {
        dx = x - wx; dy = y - wy;
        const more = (dx * fx + dy * fy) * further * (1 - h);
        dx += more * fx; dy += more * fy;
        angle = mix(fore, hand, h); from = a.wrist;
      } else if (f) {
        dx = x - ex; dy = y - ey;
        const more = (dx * ux + dy * uy) * longer * (1 - f), most = (dx * fx + dy * fy) * further * f;
        dx += more * ux + most * fx; dy += more * uy + most * fy;
        angle = mix(upper, fore, f); from = a.elbow;
      } else {
        dx = x - sx; dy = y - sy;
        const more = Math.max(0, dx * ux + dy * uy) * longer;          // the shoulder itself never gets longer
        dx += more * ux; dy += more * uy;
        angle = mix(a.turn, upper, weight[i * 3 + 2]); from = a.shoulder;
      }
      const c = cos(angle), s = sin(angle);
      spot.x = from[0] + dx * c - dy * s;
      spot.y = from[1] + dx * s + dy * c;
      if (mirrored) spot.x = 2 * AXIS - spot.x;
    };
  }

  const WAYS = { left: ['lifts', 'opens', 'loose'], right: ['lifts-right', 'opens-right', 'loose-right'] };
  // The single arm that looks most like a picture with both arms. A hand that comes out of the pocket has a picture of its own.
  const like = p => there(data.arms[p.like].sheet) ? p.like : 'hang';
  const closest = (angle, to) => angle - 2 * PI * Math.round((angle - to) / (2 * PI));      // the same angle, counted on from another one
  const bodyOf = state => state.body || (state.right === 'pocket' ? 'pocket' : 'free');
  const inside = (body, side) => data.bodies[body].arms.includes(side);
  const AIMS = { point: -.25, 'point-up': 0, 'point-down': .03, across: -.27 };        // these arms can follow a place on the page. The finger is not on the line from wrist to fingertip
  const POCKETS = Object.fromEntries(['pocket', 'pockets', 'weight-left', 'weight-right', 'quarter-left', 'quarter-right', 'touchdown-8'].map(name => [name, 1])), SHUT = new Set(['doze', 'laugh', 'sneeze', 'stretch', 'dizzy']);
  // The pose without the pictures that have not arrived yet. free: his hands may not stay in his pockets.
  function possible(state, free) {
    const next = { ...state };
    if (free && POCKETS[next.body]) Object.assign(next, { body: '', left: 'hang', right: 'hang' });
    if (free && !next.body && next.right === 'pocket') next.right = 'hang';
    const body = data.bodies[next.body];
    if (body && !there((body.whole || body.top).sheet)) next.body = '';
    for (const side of ['left', 'right']) if (next[side] !== 'pocket' && !there(data.arms[next[side]].sheet)) next[side] = REST[side];
    const own = data.bodies[next.body]?.face || '', shown = name => name && there(data.faces[name].sheet) ? name : '';
    next.eyes = shown(next.eyes ? data.eyes[next.eyes] : own);
    const [mouth, much] = next.mouth ? data.mouths[next.mouth] : [mouthed().has(own) ? own : '', 1];
    next.mouth = shown(mouth); next.much = next.mouth ? much : 0;
    if (next.wear && !there(data.wear[next.wear].sheet)) next.wear = '';
    return next;
  }
  let speaking;
  const mouthed = () => speaking ||= new Set(Object.values(data.mouths).map(([name]) => name));

  function figure() {
    const some = (from, to) => from + Math.random() * (to - from);
    const s = Object.fromEntries(Object.entries(SPRINGS).map(([name, values]) => [name, spring(0, values)]));
    const carried = frames.pocket.map((x, i) => spring(x, PACE[i])), live = Float32Array.from(data.bodies.pocket.points);
    const beats = { left: spring(0, [13, .42]), right: spring(0, [13, .42]) }, nodding = spring(0, [15, .5]);
    const body = { breath: 0, bounce: 0, hop: 0, stretch: 0 }, head = { x: 0, y: 0, roll: 0, size: 1, yaw: 0, pitch: 0 };
    const eyes = { now: '', before: '', age: 1e9, ms: 90 }, mouth = { now: '', before: '', age: 1e9, ms: 90, much: spring(0, [24, 1]) };
    const stance = { now: 'pocket', before: '', age: 1e9, ms: 90 }, base = { now: '', before: '', age: 1e9, ms: 90, wait: 0 };
    const arms = { left: arm('hang'), right: arm('pocket:right') };
    const count = nets.head.base.length / 3, lying = new Float32Array(count * 2), level = new Float32Array(count * 2), places = new Float32Array(count * 2), going = new Float32Array(nets.head.near.length * 3);
    let asked = REST, state = possible(REST), time = some(0, 60000), shaking = 0, waving = {}, clapping = 0, leap = null, waiting = 0;
    let shift = 0, nextShift = 0, glance = [0, 0], nextGlance = time + 3000, gaze = [0, 0], aside = 0, above = 0, balance = [0, 0], blinkAt = time + some(1500, 4000), blinks = 0, lid = 0;
    let speech = [], spokenFor = 0, talking = 0, flash = 0, still = false, lowers = false;
    // The page moves past him, in screens per second. He feels it as wind from below or from above. target: where his finger points.
    const wind = spring(0, [27, .92]), loft = spring(0, [18, .64]);
    // The visitor carries him: he swings from his neck, and his legs a moment later. offFloor: how much of that there is, for his shadow.
    const hangs = { all: spring(0, HANGS), legs: spring(0, HANGS) };
    let swings = null, offFloor = 0;
    // The pictures of him in the air follow each other as in a film, see film(). row: he is between the pictures a and b. leaves: what he
    // comes from. posed: the state without it. turn: how far he is turned already in the pictures, so that he isn't turned twice.
    let row = null, posed = null, flight = null, goesOut = true;
    const turn = spring(0, [11, .9]);
    let pull = 0, pulledAt = -1e9, loose = false, calmSince = 0, target = null, jumped = 0, dangle = 1;      // dangle: his legs hang freely in the air
    // Where his head looks, see around(). among: the heads around that point. turned: the one that is shown. away: how little of the first one is left.
    // wish: where the visitor points, seen from his head. follows: whether he looks there. glimpse: where he looks by himself.
    const facing = { x: spring(0, [14.5, .9]), y: spring(0, [14.5, .9]) }, shown_ = { now: '', before: '', age: 1e9, ms: 70 };
    let among = around(0, 0), away = 0, wish = { at: null, last: -1e9 }, follows = false, since = 0, glimpse = { at: null, until: 0 }, meant = [0, 0], targetSide = [0, 0];
    let beside = false;                                             // there is a conversation to his right
    let worn = { name: '' }, stroll = null, unseated = false;      // unseated: his shoulders are not where they are when he stands
    let pace = 1, tempo = 1, awakeUntil = 0, seconds = 0;           // pace: how fast his clock goes. seconds: how long this step is in real time
    const drawn = new Float32Array(live.length + 18);

    function arm(name) {
      const p = poses[name];
      return {
        pose: name, drawing: like(p), next: '', age: 0, quick: 1, way: [], after: 0, since: 0, done: 1, from: p.fore, over: 0, near: 0, aimUpper: p.upper, aimFore: p.fore, turn: 0, held: 0,
        upper: spring(p.upper, [11.5, .86]), fore: spring(p.fore, [12.5, .8]), hand: spring(p.hand, [15, .62]),
        upperLong: spring(p.upperLong, [11, 1]), foreLong: { ...spring(p.foreLong, [11, 1]), now: p.foreLong }, handLong: spring(p.handLong, [11, 1]),
        along: spring(p.seat[0], [11.5, .95]), across: spring(p.seat[1], [11.5, .95]),
        up: spring(padded(p)[0], [11.5, .95]), out: spring(padded(p)[1], [11.5, .95]), jacket: [0, 0],
        shoulder: [...p.shoulder], elbow: [...p.elbow], wrist: [...p.wrist], tip: [...p.tip],
      };
    }
    // Where the shoulder of the jacket belongs with this arm, seen from the neck like a seat. A drawn arm brings a jacket of its own.
    function padded({ arm, seat, lift, inward }) {
      const [along, across] = poses.hang.seat;
      return !arm ? [along, across] : [lift == null ? seat[0] : along + lift, inward == null ? seat[1] : across + inward];
    }
    function send(a, name, side) {
      if (a.pose === name) return;
      const old = poses[a.pose], p = poses[name], turn = 2 * PI, round = turn * Math.round((a.fore.x - old.fore) / turn);
      a.fore.x -= round;
      a.aimFore = a.fore.x;
      a.aimUpper = a.upper.x;
      // From one raised hand to another the way leads past his face, not down and up again.
      a.over = old.fore > 4 && p.fore < 0 ? turn : old.fore < 0 && p.fore > 4 ? -turn : 0;
      a.from = a.fore.x;
      a.near = Math.max(p.near, old.near);
      a.pose = name;
      a.since = 0;
      a.way = between(side, a.from, p.fore + a.over, [a.drawing, p.like]);
      a.after = a.way.length && a.way.at(-1)[1] + .16;
    }
    // The pictures that were drawn for the way of an arm: a hand that lifts off, one that opens half way up, and a loose one before it goes
    // down again. Each comes with the part of the way where it fits best.
    function between(side, from, to, ends) {
      if (abs(to - from) < .9) return [];
      return WAYS[side].filter(name => !ends.includes(name) && there(data.arms[name].sheet)).map(name => [name, (poses[name].fore - from) / (to - from)])
        .filter(([, at]) => at > .05 && at < .82).sort((a, b) => a[1] - b[1]);
    }
    // Something happens, so for a while his clock goes faster.
    const wakeUp = ms => { awakeUntil = Math.max(awakeUntil, time + ms); };
    // The pose that was asked for, as far as its pictures are here. He points up and down with other arms than to the side, and a walk goes first.
    function settle() {
      state = possible(asked, loose);
      row = null;
      if (target && there('things')) for (const side of ['left', 'right']) if (state[side] === 'point') {
        state[side] = pointing(side);
        if (state.head) state.head = 'target';
      }
      // Before his first step he turns a little to that side.
      const goes = stroll && (stroll.board || (stroll.on ? 'walk-' : 'quarter-') + stroll.way);
      if (stroll) state = { ...state, body: there((data.bodies[goes].top || data.bodies[goes].whole).sheet) ? goes : '', left: 'hang', right: stroll.on ? 'hang' : state.right, eyes: '', mouth: '', much: 0, head: stroll.way };
      posed = state;
    }
    // While he is carried, flies or lands, one picture follows the other. He is always at a place between two of them, and his joints are in
    // between as well, so no picture is bent farther than half the way to the next one. When he swings, the place is how far he swings, and
    // he swings back with other pictures than he swings out with.
    function film(passed) {
      const { x: far, v } = hangs.all, { reels, bodies } = data, now = stance.now;
      let list = null, at = 0, name = posed?.body;
      if (flight) [name, at] = [flight.name, flight.at];
      else if (swings !== null && bodies[name]?.air && (row?.name === 'swing' ? abs(far) > .07 || abs(v) > .25 : abs(far) > .12)) {
        if (abs(v) > .25) goesOut = v * far > 0;
        [name, at] = ['swing', far];
      }
      list = name === 'swing' ? reels[goesOut ? 'swing-out' : 'swing-back'] : reels[name] || [[name, 0]];
      if (!bodies[list[0][0]]?.air || !there(bodies[list[0][0]].top.sheet)) { if (row) { row = null; state = posed; } return; }
      const next = list.findIndex(([, place]) => place > at), k = next < 0 ? list.length - 1 : next, before = list[next < 0 ? k : Math.max(0, k - 1)], after = list[k];
      const t = clamp((at - before[1]) / (after[1] - before[1] || 1)), leaves = row && (row.name === name || row.much < 1 && now === row.leaves.body) ? row.leaves : bodies[now].air && now !== name && snapshot(now);
      if (leaves) leaves.age += passed;
      row = { name, a: before[0], b: after[0], t, leaves, much: leaves ? ease(0, 120, leaves.age) : 1, turn: name === 'swing' ? mix(before[1], after[1], t) : 0 };
      const { a, b, much } = row, edge = turns(a, b), to = t < edge + (state.body === a ? .08 : state.body === b ? -.08 : 0) ? a : b, body = leaves && much < turns(leaves.body, to) ? leaves.body : to;
      if (state.body !== body) state = { ...posed, body };
    }
    // Where on the way from one picture to the next the picture changes: half way. near: arms that are drawn towards the visitor are short, so
    // such a picture only bends that far, and the other one takes the rest of the way.
    const turns = (from, to) => .5 + (data.bodies[from].near ?? .5) - (data.bodies[to].near ?? .5);
    const LONG = ['upperLong', 'foreLong', 'handLong'];
    function snapshot(body) {
      const arm = ({ upper, fore, hand, along, across, ...a }) => ({ upper: upper.x, fore: fore.x, hand: hand.x, seat: [along.x, across.x], ...Object.fromEntries(LONG.map(name => [name, a[name].x])) });
      return { body, age: 0, frame: carried.map(c => c.x), left: arm(arms.left), right: arm(arms.right) };
    }
    // Where the springs of his body and of an arm go.
    function goal(i) {
      if (!row) return frames[bodyOf(state)][i];
      const to = mix(frames[row.a][i], frames[row.b][i], row.t);
      return row.much < 1 ? mix(row.leaves.frame[i], to, row.much) : to;
    }
    function drawnAs(side) {
      const p = poses[arms[side].pose];
      if (!row) return p;
      const { a, b, t, leaves, much } = row, from = poses[a + ':' + side], to = poses[b + ':' + side], old = leaves?.[side] || {}, whole = (x, y, z) => { const v = mix(x, y, t); return much < 1 ? mix(z, v, much) : v; };
      const next = { ...p, seat: from.seat.map((v, i) => whole(v, to.seat[i], old.seat?.[i])) };
      for (const name of ['upper', 'fore', ...LONG]) next[name] = whole(from[name], to[name], old[name]);
      next.hand = whole(closest(from.hand, p.hand), closest(to.hand, p.hand), closest(old.hand ?? 0, p.hand));
      return next;
    }
    function pointing(side) {
      const a = arms[side], x = side === 'left' ? target[0] : 2 * AXIS - target[0], high = atan2(a.shoulder[1] - target[1], a.shoulder[0] - x), now = a.pose, stays = .1;
      return high > (now === 'point-up' ? .5 - stays : .5 + stays) ? 'point-up' : high < -(now === 'point-down' ? .42 - stays : .42 + stays) ? 'point-down' : 'point';
    }
    const walking = () => stroll?.board ? null : stroll;
    const wanted = side => inside(bodyOf(state), side) ? bodyOf(state) + ':' + side : state[side] === 'pocket' ? 'pocket:right' : state[side];

    function change(layer, name, ms) {
      if (name === layer.now) return;
      if (layer.age > layer.ms * .5 || !layer.before) layer.before = layer.now;
      layer.now = name; layer.age = 0; layer.ms = ms;
    }
    // How strong the old and the new picture are: the new one appears over the old one, and then the old one goes.
    const strengths = layer => layer.age >= layer.ms * 1.6 ? [0, 1] : [clamp((1.6 - layer.age / layer.ms) / .6), ease(0, layer.ms, layer.age)];

    function step(passed) {
      const brisk = Math.min(Math.max(tempo, time < awakeUntil ? AWAKE : 1), speech.length ? TALKING : 9);
      pace = brisk > pace ? brisk : mix(pace, brisk, 1 - Math.exp(-passed / 400));
      const ms = passed * pace, dt = ms / 1000, talk = talking > 0, wave = (period, start = 0) => sin(time / period * 2 * PI + start);
      seconds = passed / 1000;
      time += passed;
      // --- what goes on by itself: breath, weight from one leg to the other, small movements of the head
      for (const name of ['groove', 'stride', 'giggle', 'shiver', 'sleep']) follow(s[name], state[name], dt);
      const { groove: { x: groove }, stride: { x: stride }, giggle: { x: giggle }, shiver: { x: shiver }, sleep: { x: sleep } } = s;
      const breath = (time / mix(3900, 5200, sleep)) % 1;
      body.breath = (breath < .42 ? ease(0, .42, breath) : 1 - ease(.42, 1, breath)) * (1 + sleep * 1.6);
      if (time > nextShift) { shift = shift > 0 ? some(-1, -.3) : some(.3, 1); nextShift = time + some(3800, 8000); }
      const calm = 1 - clamp(groove + stride + shiver * .5), dance = sin(time / 500 * PI) * groove, run = sin(time / 200 * PI) * stride;
      const raise = side => inside(stance.now, side) ? 0 : clamp((arms[side].upper.x - 1.7) / 1.5, -.1, 1.2), raised = raise('left') - raise('right');
      follow(s.sway, stroll?.on ? 0 : state.sway + shift * .8 * calm * (data.bodies[stance.now].whole ? .35 : 1) + dance * .8 + balance[0] * 3, dt);
      follow(s.lean, state.lean * PI / 180 + rolls() + aside * .045 + raised * .022 - s.sway.x * .012 + dance * .035 + balance[0] * .19 + wave(76) * shiver * .006 + wave(430) * wind.x * .012 + wave(1900) * s.float.x * .06, dt);
      follow(s.twist, state.twist + aside * .7 - raised * .35 + wave(9100, 1) * .12 + dance * .5 + balance[0] * .5, dt);
      // On a floor that tips forward he leans back and looks up, and on one that tips back he bends forward.
      const upright = { crouch: abs(balance[0]) * .12, rise: Math.max(0, balance[1]) * .6, shrug: abs(balance[0]) * .3, bow: Math.max(0, -balance[1]) * .42 };
      const { down, up } = ride(dt);
      dangle += ((data.bodies[bodyOf(state)].firm ? 0 : 1) - dangle) * (1 - Math.exp(-ms / 110));
      upright.crouch += up * .5 + clamp(-wind.v / 17) * .42; upright.rise += clamp(wind.v / 17) * .9; upright.shrug += up * .4 + down * .25;
      follow(s.float, state.float, dt);
      for (const part of [hangs.all, hangs.legs]) [part.speed, part.damping] = swings === null ? [21, .9] : HANGS;      // on the floor his feet stand still at once
      follow(hangs.all, swings || 0, dt);
      follow(hangs.legs, hangs.all.x, dt);
      offFloor += ((swings === null ? 0 : 1) - offFloor) * (1 - Math.exp(-ms / 70));
      film(passed);
      const tight = row ? passed * .004 : dt;            // these pictures don't wait
      follow(turn, row?.turn || 0, tight);
      for (const name in upright) follow(s[name], state[name] + upright[name], dt);
      for (const name of ['sway', 'lean', 'twist', 'crouch', 'rise', 'shrug', 'bow']) body[name] = s[name].x;
      body.shrug += giggle * (.18 + .3 * abs(wave(360))) + shiver * (.25 + .1 * wave(90));
      body.bounce = 11 * abs(dance) + 15 * abs(run) + giggle * 4 * abs(wave(360));
      jumpUp(passed);
      if (stroll) walkOn(passed);
      // --- eyes and head
      if (time > nextGlance) {
        const free = !state.busy;
        glance = glance[0] || glance[1] || !free ? [0, 0] : (beside ? [[1, 0], [.8, .3], [.7, .8]] : [[-1, 0], [1, 0], [.8, -.7], [-.8, -.7], [.7, .8]])[Math.floor(some(0, beside ? 3 : 5))];
        nextGlance = time + (glance[0] ? some(500, 1300) : some(2600, 6500));
        // Now and then he looks there with his whole head, a little or far.
        if (glance[0] && !follows && Math.random() < .5) { glimpse = { at: [glance[0] * some(.35, .6), glance[1] * some(.5, .9)], until: time + some(800, 1400) }; nextGlance = glimpse.until + 300; }
      }
      const looks = state.gx || state.gy ? [beside ? abs(state.gx) : state.gx, state.gy] : down || up ? [glance[0] * .4, down - up] : gaze[0] || gaze[1] ? gaze : glance;
      follow(s.gx, looks[0] + balance[0] * .5, dt);
      follow(s.gy, looks[1], dt);
      if (shaking > 0) shaking -= seconds;
      follow(nodding, 0, dt);
      const shake = shaking > 0 ? sin(shaking * 2 * PI * 1.9) * .62 * ease(0, .25, shaking) : 0;
      turnHead(dt, talk, shake, down - up);
      const drawn = there('looks') ? .45 : 1;          // the rest of these turns is done by his other heads
      follow(s.yaw, (state.yaw + aside) * drawn + (looks === glance ? glance[0] * .14 : 0) + shake + balance[0] * .4 + wave(5300) * .05 + wave(2900, 2) * .025 + wave(83) * shiver * .08, dt);
      follow(s.pitch, (state.pitch + above) * drawn + balance[1] * .7 - down * .35 + up * .4 + wave(4700, 4) * .05 + (talk ? wave(1300) * .06 : 0) - sleep * (.25 - .2 * body.breath) + giggle * abs(wave(360, 1)) * .22, dt);
      follow(s.tilt, (state.tilt + wave(6700, 3) * .9 + wave(3100, 5) * .4 + (talk ? wave(1900, 1) * .9 : 0) - balance[0] * 9) * PI / 180 - s.sway.x * .012 + s.yaw.x * .02 + sin(time / 500 * PI + .7) * groove * .06, dt);
      // --- mouth, brows, blinking
      speak(passed);
      const word = speech[0], [spoken, much] = word ? data.mouths[word[0]] || ['', 0] : [state.mouth, state.much];
      change(mouth, word && spoken && !there(data.faces[spoken].sheet) ? '' : spoken, word || talk ? 105 : 120);
      mouth.much.speed = word || talk ? 21 : 17;
      follow(mouth.much, much, word ? seconds : dt);
      // When he looks down with his first head, his lids go down too.
      lowers = !state.eyes && !shown_.now && there(data.faces[data.eyes.down].sheet) && facing.y.x > (lowers ? .07 : .13);
      change(eyes, lowers ? data.eyes.down : state.eyes, 110);
      if (flash > 0) flash -= passed;
      follow(s.brow, state.brow + (flash > 0 ? .8 : 0), dt);
      if (time > blinkAt) { blinks = time; blinkAt = time + (Math.random() < .15 ? 330 : some(2300, 5600)); }
      const since = time - blinks;
      lid = blinks && !SHUT.has(eyes.now) ? ease(0, 62, since) * (1 - ease(98, 190, since)) : 0;
      if (since > 200) blinks = 0;
      for (const layer of [eyes, mouth, stance, base, shown_]) layer.age += ms;
      // --- the body: springs first, then everything that comes on top
      if (walking()?.on) march(dt); else carried.forEach((c, i) => follow(c, goal(i), tight));
      for (const { upper, fore } of [arms.left, arms.right]) { upper.speed = walking()?.on ? 19 : 11.5; fore.speed = walking()?.on ? 20 : 12.5; }
      for (const side of ['left', 'right']) moveArm(side, ms, tight, run * (side === 'left' ? 1 : -1), dance);
      stand(ms);
      carry(run);
      for (const side of ['left', 'right']) joints(side);
      dress(ms, dt);
    }

    // Where his head looks. He follows the pointer in small steps for as long as it moves, and in between he looks back at the visitor.
    // While he speaks or shows a face he turns only as far as the first head goes, and with a hand at his head he keeps it still.
    function turnHead(dt, talk, shake, falls) {
      const hands = ['left', 'right'].some(side => poses[arms[side].pose].touch || arms[side].held > .1), walks = walking()?.way || (data.bodies[stance.now].leg ? stance.now.slice(5) : ''), body = data.bodies[bodyOf(state)];
      if (follows ? !wish.at || time - wish.last > 1500 || time - since > 9000 : wish.at && time - wish.last < 100 && time - since > 160) { follows = !follows; since = time; }
      const wave = (period, start = 0) => sin(time / period * 2 * PI + start), place = name => data.turns[name].place;
      let to = [0, 0], free = false;
      if (walks) to = place(walks);
      else if (!body.top) to = body.looks || to;         // he turns his head as it is drawn in the picture that comes,
      else if (leaves()) to = leaves();                  // and he looks there until the picture has gone again
      else if (!hands && !worn.name) {
        const asked = state.head === 'target' ? targetSide : state.head === 'there' ? wish.at || place('up') : state.head ? place(state.head) : null;
        free = !talk && (asked || !state.busy);
        to = !(body.full && follows) && asked || (follows ? towards(wish.at) : time < glimpse.until ? towards(glimpse.at) : beside && state.busy ? [.3, 0] : to);
        to = [to[0] + state.yaw * .45 + wave(5300) * .07 + wave(2900, 2) * .04, to[1] - state.pitch * .6 + wave(4700, 4) * .06 + falls * .5];
        if (!free) to = ahead(to);
      }
      // People blink when they turn their head far, and so does he.
      if (hypot(to[0] - meant[0], to[1] - meant[1]) > .75) { meant = to; if (time - blinks > 1200) blinkAt = Math.min(blinkAt, time + 60); }
      follow(facing.x, to[0], dt);
      follow(facing.y, to[1], dt);
      // When he shakes his head or nods, that comes on top.
      let now = [facing.x.x, facing.y.x];
      if (to[0] || to[1]) {
        const more = [now[0] + shake * .42, now[1] - clamp(nodding.x, -1, 1) * .3], from = ahead(now), goes = ahead(more);
        now = free || walks || body.looks ? more : now.map((v, i) => v + goes[i] - from[i]);
      }
      among = around(...now);
      away = 1 - (among.get('') || 0);
      // The nearest head is shown. The present one stays a little longer, and one that is turned far comes only when he is nearly there.
      let best = shown_.now, most = (among.get(best) || 0) - nets.turns[best].late + .06;
      for (const [name, much] of among) if (much - nets.turns[name].late > most) { best = name; most = much - nets.turns[name].late; }
      change(shown_, best, 70);
    }

    // A head looks best where it was drawn, so when he looks somewhere he goes most of the way to the nearest one. That one stays the
    // nearest for a little longer than the others.
    let nearest = '';
    function towards([x, y]) {
      let best = '', least = 1e9;
      const place = name => name ? data.turns[name].place : [0, 0];
      for (const name of ['', ...Object.keys(data.turns)]) if (!name || there(data.turns[name].sheet)) {
        const [u, v] = place(name), far = hypot((x - u) * 1.15, y - v) - (name === nearest ? .12 : 0);
        if (far < least) { least = far; best = name; }
      }
      nearest = best;
      const [u, v] = place(best), much = best ? .35 : .2;
      return [mix(x, u, much), mix(y, v, much)];
    }

    // Where he looks in the whole picture that he is just leaving.
    function leaves() {
      const { now, before, age } = stance, body = data.bodies[now].top ? age < 70 && data.bodies[before] : data.bodies[now];
      return body && !body.top && body.looks;
    }

    // The headphones come down on his head from above, and go up again. The sunglasses come with his left hand, and it takes them away.
    // off: how far they are from where they belong. Without that hand they appear and fade where they are.
    function dress(ms, dt) {
      if (worn.name !== state.wear && !worn.leaves) {
        if (worn.name) Object.assign(worn, { leaves: true, age: 0, held: false });
        else worn = { name: state.wear, age: 0, held: state.left === 'sunglasses', off: [0, 0], much: 0, fall: spring(-430, [12, .58]) };
      }
      const { name, leaves, off, fall } = worn;
      if (!name) return;
      worn.age += ms;
      if (name === 'phones') {
        follow(fall, leaves ? -330 : 0, dt);
        off[1] = fall.x;
        worn.much = leaves ? 1 - ease(70, 290, worn.age) : ease(0, 130, worn.age);
      } else {
        const { drawing, next, age, tip } = arms.left, holds = drawing === 'sunglasses' ? next ? 1 - ease(50, 140, age) : 1 : next === 'sunglasses' ? ease(0, 95, age) : 0;
        onHead(poses.sunglasses.tip[0], poses.sunglasses.tip[1]);
        const far = [tip[0] - spot.x, tip[1] - spot.y], there = holds === 1 && hypot(...far) < 18;
        if (there) worn.held = leaves;
        else if (!leaves && (worn.age > 1200 || state.left !== 'sunglasses' && !holds)) worn.held = false;
        for (const i of [0, 1]) off[i] = worn.held ? far[i] : off[i] * Math.exp(-ms / 45);
        const much = worn.held ? holds : leaves && (state.left !== 'sunglasses' || worn.age > 1500) ? 0 : 1;
        worn.much = worn.held ? much : mix(worn.much, much, 1 - Math.exp(-ms / 60));
      }
      if (leaves && worn.much < .02) worn = { name: '' };
    }

    // He walks. One leg after the other: its heel comes down (0), he moves on over the foot until he stands on the ball of it while the
    // other heel comes down (1), and then it swings to the front (1.2 to 2). Here is where the ankle is, seen from the hip: how far in front,
    // how high over the floor, and how the foot is tilted. The foot on the floor moves back as fast as he moves on, so it stays where it is.
    const ANKLE = 84, STEP = 340, BEAT = 255;
    function legAt(t, step, much) {
      const turned = (x, y, angle) => [x * cos(angle) - y * sin(angle) - x, x * sin(angle) + y * cos(angle) - y];
      const stands = t => {
        const up = .24 * much * (1 - ease(0, .22, t)), down = .85 * much * ease(.75, 1.35, t), heel = turned(60, ANKLE, up), ball = turned(-128, ANKLE - 8, -down);
        return [step * (.5 - t) + heel[0] + ball[0], ANKLE + heel[1] + ball[1], up - down];
      };
      if (t < 1.2) return stands(t);
      const k = (t - 1.2) / .8, h = .02, from = stands(1.2), before = stands(1.2 - h), to = stands(0), after = stands(h), lift = [0, 40 * much * sin(PI * k) ** 2, 0];
      return from.map((x, i) => x + k * k * (3 - 2 * k) * (to[i] - x) + k * (1 - k) * (1 - k) * .8 * (x - before[i]) / h - k * k * (1 - k) * .8 * (after[i] - to[i]) / h + lift[i]);
    }
    const legPhase = side => (stroll.phase + (side === data.bodies['walk-' + stroll.way].far ? 1 : 0)) % 2;
    // How much of a whole step he makes: the first and the last one are shorter.
    const RAMP = .8, stretch = () => ease(stroll.start, stroll.start + RAMP, stroll.phase) * ease(stroll.end, stroll.end - RAMP, stroll.phase);
    function gait() {
      const name = 'walk-' + stroll.way, { far } = data.bodies[name], goal = frames[name].slice(), much = stretch(), way = stroll.way === 'left' ? -1 : 1, upper = 197, lower = 205;
      goal[1] += much * (8 * cos(2 * PI * stroll.phase) - 5);
      goal[2] += way * .025 * much;
      goal[26] = goal[27] = 0;
      for (const [side, hip, knee, across] of [['left', 4, 8, -15], ['right', 6, 10, 15]]) {
        const [front, high, tilt] = legAt(legPhase(side), stroll.step * much, much), hx = goal[0] + across, hy = goal[1] + 34;
        const x = hx + way * front, y = 1310 + ANKLE - high + (side === far ? -7 : 4), long = clamp(hypot(x - hx, y - hy), 80, 460), reach = clamp(long, 0, (upper + lower) * .999);
        const angle = atan2(y - hy, x - hx) - way * Math.acos(clamp((upper * upper + reach * reach - lower * lower) / (2 * upper * reach), -1, 1)), more = long / reach;
        goal[hip] = across; goal[hip + 1] = 34;
        goal[knee] = hx + cos(angle) * upper * more; goal[knee + 1] = hy + sin(angle) * upper * more;
        goal[knee + 4] = x; goal[knee + 5] = y;
        goal[knee + 8] = x + way * (145 * cos(tilt) + 45 * sin(tilt)); goal[knee + 9] = y - 145 * sin(tilt) + 45 * cos(tilt);
      }
      return goal;
    }
    // The first picture of the walk comes from where he stands, and then every joint is exactly where the step has it.
    function march(dt) {
      const goal = gait(), left = Math.exp(-stroll.t / 75);
      stroll.from ||= carried.map((c, i) => c.x - goal[i]);
      carried.forEach((c, i) => { const to = goal[i] + stroll.from[i] * left; c.v = (to - c.x) / dt; c.x = to; });
    }
    function walkOn(ms) {
      const it = stroll;
      it.t += ms;
      if (it.board) { roll(it); return; }
      if (!it.on) { it.on = shown_.now === it.way || it.t > (there('heads') ? 400 : 60); if (it.on) { it.t = 0; settle(); } return; }
      if (it.phase >= it.end) { stroll = null; settle(); it.done?.(); return; }
      const next = Math.min(it.end, it.phase + ms / BEAT);
      it.gone += (it.way === 'left' ? -1 : 1) * it.step * stretch() * (next - it.phase);
      it.phase = next;
    }
    // On his skateboard he pushes off softly and stops softly, or he comes rolling in. The board waits until he stands on it.
    function roll(it) {
      if (stance.now !== it.board && it.t < 700) { it.since = it.t; return; }
      const t = clamp((it.t - it.since) / it.ms);
      it.gone = it.far * (it.rolling ? 1 - (1 - t) ** 2.4 : t * t * (3 - 2 * t));
      if (t < 1) return;
      stroll = null;
      settle();
      it.done?.();
    }
    // At first he leans back a little, and forward when it stops.
    const rolls = () => stroll?.board && stance.now === stroll.board ? sign(-stroll.far) * .055 * (stroll.rolling ? -1 : cos(PI * clamp((stroll.t - stroll.since) / stroll.ms))) : 0;
    // How his arms swing: each with the leg on the other side.
    function swung(side) {
      const much = stretch(), front = cos(PI * legPhase(side === 'left' ? 'right' : 'left')), way = (stroll.way === 'left' ? -1 : 1) * (side === 'left' ? -1 : 1);
      return [way * much * .36 * front, way * much * (.37 * front + .16 + .1 * Math.max(0, front))];
    }

    // When the page rushes upwards he falls past it: his arms and he himself are lifted. When it rushes down he is pressed to the floor.
    // Where it stops he goes on for a moment, so he lands with soft knees.
    function ride(dt) {
      const blows = time - pulledAt < 120 ? pull : 0;
      wind.speed = abs(blows) < abs(wind.x) && blows * wind.x >= 0 ? 10 : 27;         // it comes at once and dies down softly, so the single turns of a mouse wheel are one movement
      follow(wind, blows, seconds);
      const felt = speed => 1 - Math.exp(-Math.max(0, speed)), down = felt(wind.x), up = felt(-wind.x);       // a single turn of the mouse wheel is enough to feel it
      follow(loft, ease(0, .9, down), dt);
      if (abs(wind.x) > .15) calmSince = time;
      // At speed even the hand in his pocket comes out, and it goes back when all is calm.
      const free = down > .5 || loose && time - calmSince < 700;
      if (free !== loose) { loose = free; settle(); }
      return { down, up };
    }

    // He gathers himself, leaves the floor and lands softly.
    function jumpUp(ms) {
      const floats = Math.max(0, s.float.x * (74 + 9 * sin(time / 520)) + 40 * loft.x);
      if (!leap) { jumped *= .8; body.hop = jumped + floats; body.stretch *= Math.exp(-ms / 60); return; }
      leap.t += ms;
      const { t, high } = leap, down = leap.soon ? 0 : 150, air = 170 + high * 3.4, land = 190;
      jumped = t > down && t < down + air ? high * 4 * ((t - down) / air) * (1 - (t - down) / air) : 0;
      body.hop = jumped + floats;
      body.stretch = t < down ? -.02 * sin(PI / 2 * t / down) : t < down + air ? mix(.012, 0, (t - down) / air) : -.026 * sin(PI * clamp((t - down - air) / land));
      s.crouch.x = t < down ? Math.max(s.crouch.x, .3 * ease(0, down, t)) : t < down + air ? s.crouch.x * .85 : Math.max(s.crouch.x, .26 * sin(PI * clamp((t - down - air) / land)));
      if (t > down + air + land) leap = --leap.times > 0 ? { ...leap, t: 0 } : null;
    }

    // How far an arm that points has to turn from where it was drawn, so that the finger shows to the target.
    function toward(a, p, side) {
      const drawn = p.fore + p.hand + AIMS[p.arm], x = side === 'left' ? target[0] : 2 * AXIS - target[0];
      return clamp(closest(atan2(target[1] - a.elbow[1], x - a.elbow[0]), drawn) - drawn, ...(p.arm === 'across' ? [-.35, .35] : [-.85, .85]));
    }
    function moveArm(side, ms, dt, run, dance) {
      const a = arms[side];
      send(a, wanted(side), side);
      const p = drawnAs(side), aside = p.arm in AIMS && target ? toward(a, p, side) : 0, to = p.fore + a.over + aside;
      a.since += ms;
      const rises = to > a.from + 1.2, sinks = to < a.from - 1.2 && poses[a.pose].fore > 0;      // elbow first on the way up, upper arm first on the way down
      a.aimUpper += (p.upper + aside * .4 - a.aimUpper) * (row ? 1 : 1 - Math.exp(-ms / (rises ? 130 : 50)));
      a.aimFore += (to - a.aimFore) * (row ? 1 : 1 - Math.exp(-ms / (rises ? 45 : sinks ? 120 : 75)));
      const beat = beats[side], hanging = p.arm === 'hang', wave = (period, start = 0) => sin(time / period * 2 * PI + start + (side === 'left' ? 0 : 2));
      follow(beat, 0, dt);
      const [walks, bends] = walking()?.on ? swung(side) : [0, 0];
      let swing = 0, clap = 0;
      if (waving[side] > 0) {
        const left = waving[side] -= seconds, whole = waving[side + 'For'];
        swing = sin((whole - left) * 2 * PI * 2.15) * ease(0, .3, whole - left) * ease(0, .35, left);
      }
      if (clapping > 0) { clapping -= seconds / 2; clap = abs(sin(clapping * PI * 3.4)) * .3 * ease(0, .2, clapping); }
      const lift = hanging ? clamp(loft.x, 0, 1.1) * (1 + .12 * wave(330)) : 0;
      const drawn = !p.arm, idle = (hanging ? wave(4300) * .014 - body.sway * .02 + body.breath * .012 : wave(3300) * .012) * (drawn ? .5 : 1);
      follow(a.upper, a.aimUpper + lift * .7 + idle + a.turn * (hanging ? .25 : .8) + beat.x * .35 + swing * .05 + clap * .35 + run * .2 + dance * .1 + walks, dt);
      follow(a.fore, a.aimFore + lift * 1.05 + idle * 1.8 + a.turn * (hanging ? .1 : .8) + beat.x + swing * .4 + clap + run * .26 + dance * .13 + bends, dt);
      const last = p.level ? to - a.fore.x - a.fore.v * .083 : -clamp(a.fore.v * .055, -.5, .5);      // the hand comes last, but a cup stays upright
      follow(a.hand, p.hand + wave(2700, 1) * (drawn ? .008 : .02) + last + swing * .12 - clap * .6, dt);
      for (const part of ['upperLong', 'foreLong', 'handLong']) follow(a[part], p[part], dt);
      const seat = nets.bodies[stance.now].seats?.[side] || (p.arm || waiting > 170 || stance.now === bodyOf(state) ? p : poses.hang).seat;      // the shoulders of a whole figure come just before it
      follow(a.along, seat[0], dt);
      follow(a.across, seat[1], dt);
      const [up, out] = padded(p);
      follow(a.up, up, dt);
      follow(a.out, out, dt);
      const whole = to - a.from, done = a.done = abs(whole) < .3 ? a.since / 160 : clamp((a.fore.x - a.from) / whole);
      a.foreLong.now = a.foreLong.x * (1 - a.near * sin(PI * clamp(done)) * clamp((abs(whole) - .9) / 1.2));    // it comes towards us on the way
      // The next picture on his way comes when he is nearer to it than to the one before.
      if (a.next) {
        a.age += ms;
        if (a.age > 150 * a.quick) { a.drawing = a.next; a.next = ''; }
      } else if (p.first && a.drawing !== like(p)) {
        const { way, after } = a, { goes } = poses[a.drawing], starts = i => i ? (way[i - 1][1] + way[i][1]) / 2 : Math.min(way[0][1] / 2, goes);
        if (done > (after ? Math.max(p.comes, after) : Math.min(p.comes, goes)) || a.since > 420) {
          a.next = like(p); a.age = 0; a.quick = after ? .7 : 1; a.way = [];
        } else {
          let i = -1;
          while (i + 1 < way.length && done > starts(i + 1)) i++;
          if (i >= 0) { a.next = way[i][0]; a.age = 0; a.quick = .6; way.splice(0, i + 1); }
        }
      }
    }

    // Are his hips, his shoulders and his head nearly where they are in this picture? Else its net would be torn between them.
    function close(name) {
      if (!data.bodies[name].whole) return true;
      const place = at => { const x = at(0) + sin(at(2)) * at(3), y = at(1) - cos(at(2)) * at(3); return [at(0), at(1), x + at(20), y + at(21)]; };
      const now = place(i => carried[i].x), goal = place(i => frames[name][i]);
      return hypot(now[0] - goal[0], now[1] - goal[1]) < 18 && hypot(now[2] - goal[2], now[3] - goal[3]) < 20
        && ['left', 'right'].every(side => { const { seat } = poses[name + ':' + side]; return hypot(arms[side].along.x - seat[0], arms[side].across.x - seat[1]) < 26; });
    }
    // Which picture of the body is there. Usually it changes on the way to the new pose. But where a hand goes into the pocket, to the
    // head or in front of the body, he moves with single arms until the hands have arrived. When he sits down, his legs change first,
    // and he gets up on his own legs at once. A runner who turns back faces the visitor on the way.
    function stand(ms) {
      const { now } = stance, final = bodyOf(state), first = name => POCKETS[name] || data.bodies[name].late, legs = data.bodies[final].hem || data.bodies[final].leg ? final : '', walks = data.bodies[now].leg || data.bodies[final].leg;
      base.wait = legs === base.now ? 0 : base.wait + ms;
      if ((base.wait > (legs ? 80 : 0) || walks) && base.age > base.ms * 1.6) change(base, legs, 90);
      unseated = !!data.bodies[now].leg || unseated && ['left', 'right'].some(side => hypot(arms[side].along.x - poses.hang.seat[0], arms[side].across.x - poses.hang.seat[1]) > 8);
      const flies = data.bodies[final].air, quickly = flies && data.bodies[now].air;            // these pictures follow each other as in a film
      const through = !flies && now !== 'free' && final !== 'free' && now !== final && !(POCKETS[now] && POCKETS[final]) && (first(now) || first(final) || RUNS[now] && RUNS[final]);
      const want = through ? 'free' : final;
      if (want === now) { waiting = 0; return; }
      waiting += ms;
      if (stance.age < stance.ms * (quickly ? 1 : 1.6)) return;
      const settled = side => { const a = arms[side], p = poses[a.pose], near = POCKETS[want] ? POCKETS[now] ? .5 : .16 : data.bodies[want].front ? .2 : .3; return abs(a.fore.x - p.fore - a.over) < near && abs(a.upper.x - p.upper) < near && abs(a.fore.v) < near * 15; };
      if (first(want) ? waiting < 620 && !(data.bodies[want].arms.every(settled) && close(want)) : !first(now) && !walks && !flies && !data.bodies[now].firm && waiting < 80) return;
      // His arms come out of the picture with the hands they had in it, or already with the next ones if they are well on the way.
      for (const side of ['left', 'right']) if (inside(now, side) && !inside(want, side)) {
        const a = arms[side], p = poses[a.pose];
        a.drawing = like(p.arm && a.done > p.comes ? p : poses[now + ':' + side]); a.next = '';
      }
      if (!through) waiting = 0;
      change(stance, want, through ? 60 : quickly ? 40 : 90);
    }

    // The joints of back, hips, legs and head: where the springs are, and then breath, sway, lean and the rest.
    // A runner brings both feet together under him and stretches out again: where hips, knees and feet are in between, seen from the pelvis.
    const GATHERED = { left: [[74, 176], [-34, 268], [-96, 300]], right: [[34, 190], [14, 372], [66, 410]] }, RUNS = { run: 1, 'run-left': -1 };
    function carry(run) {
      const c = i => carried[i].x, set = (i, x, y) => { live[i * 2] = x; live[i * 2 + 1] = y; };
      const dx = body.sway * 12, dy = body.crouch * 95 - body.bounce, hung = hangs.all.x - turn.x, after = hangs.legs.x - turn.x, long = c(3) * (1 - .13 * body.bow) + 3 * body.breath;
      const px = c(0) + dx - sin(hung) * long, py = c(1) + dy - (1 - cos(hung)) * long;           // his neck stays where the visitor holds him
      const low = c(2) + body.lean * .4 + hung, high = c(2) + body.lean + hung;
      const wx = px + sin(low) * long * .42, wy = py - cos(low) * long * .42, nx = wx + sin(high) * long * .58, ny = wy - cos(high) * long * .58 + 14 * body.bow;
      set(PELVIS, px, py); set(WAIST, wx, wy); set(NECK, nx, ny);
      body.angle = atan2(nx - wx, wy - ny);
      for (const [side, start, hip, way, plant] of [['left', LEG.left, 4, -1, c(26)], ['right', LEG.right, 6, 1, c(27)]]) {
        const runs = RUNS[stance.now] || 0, pass = runs ? clamp(s.stride.x) * (.5 - .5 * cos(time / 200 * PI)) : 0, together = GATHERED[runs * way < 0 ? 'left' : 'right'];
        const hang = clamp(s.float.x + loft.x * .45, 0, 1.15) * dangle, swing = hang * (sin(time / 560 + way) * 9 - wind.v * .35);          // in the air his legs dangle
        const turn = body.lean * .3 + hung, hx = c(hip), hy = c(hip + 1), free = 1 - plant * (1 - clamp(hang)), knee = side === 'left' ? 8 : 10, step = run * way;
        set(start, px + hx * cos(turn) - hy * sin(turn), py + hx * sin(turn) + hy * cos(turn) + way * body.sway * 3);
        set(start + 1, c(knee) + dx * (1 - .52 * plant) + way * (body.crouch * 26 + hang * 10) + step * 16 + swing * .4, c(knee + 1) + dy * (1 - .52 * plant) - abs(step) * 6 - hang * (way < 0 ? 16 : 9));
        set(start + 2, c(knee + 4) + dx * free + step * 34 - way * hang * 5 + swing, c(knee + 5) + dy * free - 19 * body.rise * plant * (1 - clamp(hang)) - hang * (way < 0 ? 34 : 17));
        set(start + 3, c(knee + 8) + dx * free + step * 34 - way * hang * 12 + swing * 1.25, c(knee + 9) + dy * free - hang * (way < 0 ? 22 : 8));
        if (abs(hung) + abs(after) > .002) for (let i = start + 1; i < start + 4; i++) {
          const angle = after * 1.15, x = live[i * 2] - c(0) - dx, y = live[i * 2 + 1] - c(1) - dy;
          set(i, px + x * cos(angle) - y * sin(angle), py + x * sin(angle) + y * cos(angle));
        }
        if (pass) for (let i = 0; i < 3; i++) set(start + 1 + i, mix(live[(start + 1 + i) * 2], px + together[i][0] * runs, pass), mix(live[(start + 1 + i) * 2 + 1], py + together[i][1], pass));
      }
      const tilt = s.tilt.x + body.lean * .7 + hung * .5, hx = c(20), hy = c(21), nod = s.pitch.x + nodding.x;
      head.x = nx + hx * cos(tilt) - hy * sin(tilt); head.y = ny + hx * sin(tilt) + hy * cos(tilt) - clamp(nod, -1, 1) * 4 + body.bow * 6;
      head.roll = c(22) + tilt;
      head.size = c(23) * (1 + body.bow * .035);
      head.yaw = c(24) + clamp(s.yaw.x, -1.2, 1.2) * TURN;
      head.pitch = c(25) + (clamp(nod, -1.3, 1.3) - body.bow * .3) * NOD;
    }
    // Where a point of the first head is now.
    function onHead(x, y, z = 70) {
      const [mx, my] = data.head.middle;
      turned(x - mx, y - my, z, head.yaw, head.pitch);
      const c = cos(head.roll) * head.size, d = sin(head.roll) * head.size, { x: u, y: v } = spot;
      spot.x = head.x + u * c - v * d;
      spot.y = head.y + u * d + v * c;
    }

    // The joints of an arm on the page: the shoulder moves with the body and is lifted as high as it was drawn,
    // and a hand at his head stays there. For the right arm everything is mirrored.
    function joints(side) {
      const a = arms[side], p = poses[a.pose], right = side === 'right', at = x => right ? 2 * AXIS - x : x;
      const ux = sin(body.angle) * (right ? -1 : 1), uy = -cos(body.angle), along = a.along.x + 22 * body.shrug + 1.5 * body.breath, across = a.across.x * (1 + .01 * body.breath);
      a.shoulder[0] = at(live[0]) + ux * along - uy * across; a.shoulder[1] = live[1] + uy * along + ux * across;
      const higher = along - a.along.x + a.up.x;
      a.jacket[0] = at(at(live[0]) + ux * higher - uy * a.out.x); a.jacket[1] = live[1] + uy * higher + ux * a.out.x;
      a.turn = (body.angle - (p.arm ? 0 : row ? goal(2) : frames[a.pose.split(':')[0]][2])) * (right ? -1 : 1);
      a.elbow[0] = a.shoulder[0] + cos(a.upper.x) * a.upperLong.x; a.elbow[1] = a.shoulder[1] + sin(a.upper.x) * a.upperLong.x;
      a.wrist[0] = a.elbow[0] + cos(a.fore.x) * a.foreLong.now; a.wrist[1] = a.elbow[1] + sin(a.fore.x) * a.foreLong.now;
      const stays = p.touch && a.drawing === like(p) && !a.next;
      if (stays) a.touches = p;
      a.held = mix(a.held, stays ? 1 : 0, stays ? .12 : .22);
      a.shown = null;
      if (a.held > .01) {
        // How far the place on his head has gone from where the fingertips would come to rest. The hand goes with it.
        const { tip, upper: to, upperLong, fore: on, foreLong, hand, handLong } = a.touches;
        onHead(right ? 2 * data.head.middle[0] - tip[0] : tip[0], tip[1]);
        const toX = a.wrist[0] + (at(spot.x) - a.shoulder[0] - cos(to) * upperLong - cos(on) * foreLong - cos(on + hand) * handLong) * a.held;
        const toY = a.wrist[1] + (spot.y - a.shoulder[1] - sin(to) * upperLong - sin(on) * foreLong - sin(on + hand) * handLong) * a.held;
        const long = hypot(toX - a.shoulder[0], toY - a.shoulder[1]), one = a.upperLong.x, two = a.foreLong.now, much = Math.max(1, long / (one + two) * 1.001);
        const inner = Math.acos(clamp((one * one * much * much + long * long - two * two * much * much) / (2 * one * much * long), -1, 1));
        const base = atan2(toY - a.shoulder[1], toX - a.shoulder[0]);
        const bent = sign((a.wrist[0] - a.shoulder[0]) * (a.elbow[1] - a.shoulder[1]) - (a.wrist[1] - a.shoulder[1]) * (a.elbow[0] - a.shoulder[0])) || 1;
        const upper = base + bent * inner;
        a.elbow[0] = a.shoulder[0] + cos(upper) * one * much; a.elbow[1] = a.shoulder[1] + sin(upper) * one * much;
        a.wrist[0] = toX; a.wrist[1] = toY;
        a.shown = { upper: closest(upper, a.upper.x), fore: closest(atan2(toY - a.elbow[1], toX - a.elbow[0]), a.fore.x) };
      }
      const angle = (a.shown?.fore ?? a.fore.x) + a.hand.x;
      a.tip[0] = a.wrist[0] + cos(angle) * a.handLong.x; a.tip[1] = a.wrist[1] + sin(angle) * a.handLong.x;
      [a.shoulder, a.elbow, a.wrist, a.tip].forEach(([x, y], i) => { live[(ARM[side] + i) * 2] = at(x); live[(ARM[side] + i) * 2 + 1] = y; });
    }

    function speak(ms) {
      if (talking > 0) talking -= ms;
      if (!speech.length) return;
      talking = 350;
      spokenFor += ms;
      while (speech.length && spokenFor >= speech[0][1]) {
        spokenFor -= speech.shift()[1];
        const next = speech[0];
        if (!next) { spokenFor = 0; break; }
        if (next[2]) stress(next[2]);
      }
    }
    // A stressed word moves the head, the brows and the hand that is up.
    function stress(much) {
      nodding.v -= much * some(1.4, 2.4);
      if (much > .8) flash = some(260, 480);
      for (const side of ['left', 'right']) if (poses[arms[side].pose].arm && poses[arms[side].pose].arm !== 'hang') beats[side].v -= much * some(1.6, 3);
    }

    const slide = (yaw, pitch) => [data.head.rim * sin(yaw), -data.head.rim * sin(pitch)];
    // The face as it is now, on his own head or on the one of another picture. Leaves the knots in places.
    function shape(own) {
      const { base, high, low, lids, iris, upper, brows } = nets.head, zero = own?.moved, moved = name => name ? data.faces[name].moved : zero, last = own ? count : data.head.ring[0];
      const [a, b, c, d, shut] = [moved(eyes.before), moved(eyes.now), moved(mouth.before), moved(mouth.now), data.faces.doze.moved];
      const e = eyes.age >= eyes.ms ? 1 : ease(0, eyes.ms, eyes.age), m = mouth.age >= mouth.ms ? 1 : ease(0, mouth.ms, mouth.age), much = clamp(mouth.much.x, 0, 1.1);
      const stays = own ? 1 : ease(.72, .5, away);      // a head that is turned away has the look of its own picture
      for (let i = 0; i < last; i++) for (let k = i * 2, end = k + 1; k <= end; k++) {
        const mine = zero ? zero[k] : 0, one = mix(a ? a[k] : 0, b ? b[k] : 0, e), two = mine + (mix(c ? c[k] : 0, d ? d[k] : 0, m) - mine) * (mouth.now || mouth.before ? much : 0);
        let v = (high[i] * one + low[i] * two + (1 - high[i] - low[i]) * mine) * stays;
        if (own && lids[i] && lid) v = mix(v, shut[k], lid);
        lying[k] = base[i * 3 + k % 2] + v;
      }
      if (!own) for (const [name, share] of among) if (name) { const { moved } = nets.turns[name]; for (let k = 0; k < last * 2; k++) lying[k] += moved[k] * share; }
      if (!own && lid) for (let i = 0; i < last; i++) if (lids[i]) for (const k of [0, 1]) {
        let goes = base[i * 3 + k];
        for (const [name, share] of among) goes += nets.turns[name].shut[i * 2 + k] * share;
        lying[i * 2 + k] = mix(lying[i * 2 + k], goes, lid);
      }
      for (let i = 0; i < last; i++) {
        if (iris[i]) { lying[i * 2] += 6.6 * s.gx.x * mix(.3, 1, stays); lying[i * 2 + 1] += 2.6 * s.gy.x * mix(.3, 1, stays); }
        lying[i * 2 + 1] += 1.7 * s.gy.x * upper[i] - 8 * s.brow.x * brows[i];
      }
      if (!own) level.set(lying);
      lay(0, last, own);
    }
    // Between two heads the far eye and the far brow of the picture would slip over the outline of his face. So close to it they keep their
    // distance as they were drawn. level: where the knots of his face are without that.
    function edges(name) {
      const { edge, moved, shut } = nets.turns[name], { oval, ring: [last] } = data.head, long = oval.length, { base, lids } = nets.head;
      lying.set(level);
      const shift = (o, k) => level[o * 2 + k] - base[o * 3 + k] - moved[o * 2 + k];
      for (const [i, j, much] of edge) for (const k of [0, 1]) {
        const goes = (shift(oval[(j + long - 1) % long], k) + 2 * shift(oval[j], k) + shift(oval[(j + 1) % long], k)) / 4;
        lying[i * 2 + k] = mix(level[i * 2 + k], base[i * 3 + k] + (lids[i] ? mix(moved[i * 2 + k], shut[i * 2 + k], lid) : moved[i * 2 + k]) + goes, much);
      }
      lay(0, last);
    }
    // Where the ring around his head and his hair are, on the picture that is shown. His hair reaches as far as it does on the heads that
    // he is between: so far this picture is drawn out or pushed together.
    function surround(name) {
      const { near, hair, jaw, most } = nets.head, { oval, ring: [first] } = data.head, mine = nets.turns[name], ring = near.length, long = oval.length;
      const shift = (k, side) => { const o = oval[(k + long) % long] * 2 + side; return lying[o] - nets.head.base[(o >> 1) * 3 + side] - mine.moved[o]; };
      for (let i = 0; i < ring; i++) {
        let x = 0, y = 0, far = 0, high = 0;
        for (const [name, share] of among) {
          const { way, reach } = nets.turns[name];
          x += share * way[i * 2]; y += share * way[i * 2 + 1];
          far += share * reach[i] * way[i * 2]; high += share * reach[i] * way[i * 2 + 1];
        }
        const own = hypot(mine.way[i * 2], mine.way[i * 2 + 1]) || 1e-6;
        going[i * 3] = clamp(hypot(far, high) / (own * mine.reach[i]), .12, most[i]);
        const goes = own / (hypot(x, y) || 1e-6);
        going[i * 3 + 1] = x * goes; going[i * 3 + 2] = y * goes;
      }
      for (let round = 0; round < 2; round++) for (let i = 0, before = going[(ring - 1) * 3], start = going[0]; i < ring; i++) {      // neighbours never differ much
        const now = going[i * 3], next = i + 1 < ring ? going[i * 3 + 3] : start;
        going[i * 3] = (before + 2 * now + next) / 4;
        before = now;
      }
      for (let i = 0; i < ring; i++) for (const k of [0, 1]) {
        const j = near[i], goes = lying[oval[j] * 2 + k] + going[i * 3 + 1 + k] * going[i * 3];
        lying[(first + i) * 2 + k] = jaw[i] ? mix(goes, mine.own[i * 2 + k] + (shift(j - 1, k) + 2 * shift(j, k) + shift(j + 1, k)) / 4, jaw[i]) : goes;
      }
      hair.forEach((i, n) => { for (const k of [0, 1]) lying[(first + ring + n) * 2 + k] = lying[oval[near[i]] * 2 + k] * .52 + lying[(first + i) * 2 + k] * .48; });
      lay(first, count);
    }
    // From where the knots lie on a head that looks at us to where they are on the page.
    function lay(from, to, own) {
      // When he turns his own head, the outline stays where it is and the face slides over it. On another picture it goes as it was drawn.
      const [slideX, slideY, awayX, awayY] = own ? [0, 0, 0, 0] : [...slide(carried[24].x, carried[25].x), carried[BACK].x, carried[BACK + 1].x];
      const { base, flat, back } = nets.head, [mx, my] = data.head.middle, cr = cos(head.roll) * head.size, sr = sin(head.roll) * head.size, less = mix(1, .6, away);
      for (let i = from; i < to; i++) {
        const x = lying[i * 2] - mx, y = lying[i * 2 + 1] - my;
        turned(x, y, own ? base[i * 3 + 2] : flat[i] * less, head.yaw, head.pitch);
        const far = own ? 0 : back[i], u = mix(spot.x, x, far) + slideX + awayX * far, v = mix(spot.y, y, far) + slideY + awayY * far;      // from every side a head is as large
        places[i * 2] = head.x + u * cr - v * sr;
        places[i * 2 + 1] = head.y + u * sr + v * cr;
      }
    }
    const onFace = (x, y, i) => { spot.x = places[i * 2]; spot.y = places[i * 2 + 1]; };
    // Which of his heads are there, and how strong. The new one lies under the old one, which fades away, at once where he no longer looks
    // there. Both have the same outline, so nothing behind them shines through.
    function heads() {
      const left = shown_.before === shown_.now ? 0 : (1 - ease(0, shown_.ms, shown_.age)) * ease(.04, .3, among.get(shown_.before) || 0);
      return [[shown_.now, 1], [shown_.before, left]].filter(([, much]) => much > .01);
    }
    function necks(brush, strength, chest) {
      const [mx, my] = data.head.middle, [p, q, r, s, x0, y0] = chest, c = cos(head.roll) * head.size, d = sin(head.roll) * head.size;
      for (const [name, much] of heads()) if (name) {
        const { neck, moved } = nets.turns[name], { base } = nets.head, shift = (i, k) => lying[i * 2 + k] - base[i * 3 + k] - moved[i * 2 + k];
        brush.put(neck, (x, y, i) => {
          const [a, b, t] = neck.over[i], u = x - mx + mix(shift(a, 0), shift(b, 0), t), v = y - my + mix(shift(a, 1), shift(b, 1), t);      // above it goes with the jaw
          spot.x = mix(p * x + q * y + x0, head.x + u * c - v * d, neck.holds[i]); spot.y = mix(r * x + s * y + y0, head.y + u * d + v * c, neck.holds[i]);
        }, much * strength);
      }
    }
    // What he wears lies on his head like a mask that is bent a little.
    function wearing(brush, strength) {
      const { name, off, much } = worn;
      if (!name) return;
      const { bulge } = data.wear[name], middle = data.head.middle[0];
      brush.put(nets.wear[name], (x, y) => { onHead(x, y, bulge * (1 - Math.min(1, abs(x - middle - 8) / 129) ** 4)); spot.x += off[0]; spot.y += off[1]; }, much * strength);
    }
    function drawFace(brush, strength, own) {
      const { blink } = nets.head, mine = own?.face || '';
      let whole = strength;
      const lay = (name, much, mask) => { if (name && name !== mine) brush.put(nets.faces[name], onFace, much * whole, 0, mask === 'lids' || mask === 'eyes' && data.faces[name].lids ? blink : nets.faces[name][mask]); };
      const over = (layer, mask, much) => {
        const t = ease(0, layer.ms, layer.age);
        if (t < 1) lay(layer.before, (layer.now && layer.now !== mine ? 1 : 1 - t) * much, mask);
        lay(layer.now, t * much, mask);
      };
      shape(own);
      for (const [name, much] of own ? [['', 1]] : heads()) {
        whole = strength * much;
        if (!own) { edges(name); surround(name); brush.put(nets.turns[name], onFace, whole); }
        if (!name) {                                      // his other heads have one look only, but their eyes close too
          over(mouth, 'mouth', ease(.04, .28, mouth.much.x));
          over(eyes, 'eyes', 1);
        }
        const closed = nets.blinks[nets.turns[name].blink];
        if (!lid) continue;
        if (closed) brush.put(closed, onFace, ease(.25, .8, lid) * whole, 0, blink);
        else lay('doze', ease(.25, .8, lid), 'lids');
      }
    }

    // His shoulders go ahead to the next picture. As long as he still stands, his sleeves stay at the jacket, and only the elbow goes along.
    function seated(a, { seat }, right) {
      if (unseated) return a;
      const [nx, ny, wx, wy] = data.bodies.free.points, longer = hypot(live[0] - live[2], live[1] - live[3]) / hypot(nx - wx, ny - wy);
      const [along, across] = [a.along.x - seat[0] * longer, a.across.x - seat[1]].map(away => away - clamp(away, -8, 8));
      if (!along && !across) return a;
      const ux = sin(body.angle) * (right ? -1 : 1), uy = -cos(body.angle), shoulder = [a.shoulder[0] - ux * along + uy * across, a.shoulder[1] - uy * along - ux * across];
      const dx = a.elbow[0] - shoulder[0], dy = a.elbow[1] - shoulder[1];
      return { ...a, shoulder, upper: { x: closest(atan2(dy, dx), a.upper.x) }, upperLong: { x: hypot(dx, dy) } };
    }

    const posture = () => [...live, head.x, head.y, body.hop, head.roll * 250, head.yaw * 250, head.pitch * 250, lid * 40, s.gx.x * 7, s.gy.x * 7, s.brow.x * 8, mouth.much.x * 40, carried[BACK].x, carried[BACK + 1].x, facing.x.x * 160, facing.y.x * 160, ...(worn.off || [0, 0]), (worn.much || 0) * 60];
    function draw(context, view, wide, high, fine) {
      const brush = paint();
      if (!brush) return;
      drawn.set(posture());
      const standing = name => !!data.bodies[name].top, [old, fresh] = strengths(stance), { now, before, age } = stance;
      const parts = side => {
        const a = arms[side], now = a.shown ? { ...a, upper: { x: a.shown.upper }, fore: { x: a.shown.fore } } : a;
        const age = a.age / a.quick, layers = a.next ? [[a.drawing, clamp(1 - (age - 95) / 55)], [a.next, ease(0, 95, age)]] : [[a.drawing, 1]];
        return layers.flatMap(([name, strength]) => [nets.arms[name].under, nets.arms[name]].filter(Boolean).map(made => [made, reach(seated(now, poses[name], side === 'right'), poses[name], made.weights, side === 'right'), strength]));
      };
      const drawArm = (side, strength, far) => {
        const all = parts(side), shadow = move => (x, y, i) => { move(x, y, i); spot.x += 5.5; spot.y += 8.5; };
        if (!far) for (const [made, move, much] of all) brush.put(made, shadow(move), much * strength, .3);
        for (const [made, move, much] of all) { brush.put(made, move, much * strength); if (far) brush.put(made, move, much * strength, FAR); }
      };
      const behind = side => poses[arms[side].drawing].late || poses[arms[side].next]?.late || poses[arms[side].pose].late;
      const full = name => !!data.bodies[name]?.full, necked = name => full(name) || !!data.bodies[name]?.leg;      // these jackets have a neck of their own
      // When he turns or changes the leg he rests on, his feet point another way. So the shoes of both pictures stay as they were drawn.
      const steps = full(now) || full(bodyOf(state)) || full(before) && age < 500, shod = (name, joints) => {
        if (steps) for (const i of [LEG.left + 3, LEG.right + 3]) for (const k of [0, 1]) joints[i * 2 + k] = joints[i * 2 - 2 + k] + data.bodies[name].points[i * 2 + k] - data.bodies[name].points[i * 2 - 2 + k];
        return joints;
      };
      const wider = 1 + .011 * body.breath, bent = name => bones(data.bodies[name].points, shod(name, live.slice()), null, null, wider);
      // When he sits down, his own thighs stay until the others lie where they belong.
      const [gone, come] = strengths(base), late = !base.before && data.bodies[base.now]?.feet === 'LR' ? clamp((320 - base.age) / 120) : 0, foreign = base.now ? Math.min(come, 1 - late) : base.before ? gone * (1 - come) : 0;
      const top = (name, strength) => {                // it ends above the knees, softly where other legs than his own come out of it
        const made = nets.bodies[name];
        const end = (foreign || late) && made.knots.filter((_, i) => i % 4 === 1).map(y => 1 - Math.max(ease(950, 1035, y) * foreign, ease(1000, 1056, y) * (late && come)));
        const joints = shod(name, live.slice());
        for (const side of ['left', 'right']) if (!inside(name, side)) {
          const { shoulder: [x, y], jacket } = arms[side];
          [joints[ARM[side] * 2], joints[ARM[side] * 2 + 1]] = !data.bodies[name].leg ? jacket : [side === 'right' ? 2 * AXIS - x : x, y];
        }
        brush.put(made, flow(made.skin, bones(data.bodies[name].points, joints, null, null, wider), body.twist * 13), strength, 0, end, data.bodies[name].arms.length > 0 && !full(name));
      };
      const all = name => bones(data.bodies[name].points, live, data.bodies[name].head, head, wider);
      const strides = (name, strength) => {              // the leg that is farther away is in the shade of the other one
        const { leg, skins } = nets.bodies[name], { far, points } = data.bodies[name], m = bones(points, live, null, null, 1);
        for (const side of [far, far === 'left' ? 'right' : 'left']) { brush.put(leg, flow(skins[side], m), strength); if (side === far) brush.put(leg, flow(skins[side], m), strength, FAR); }
      };
      // The neck of the turned head, where it belongs on the jacket of this walk.
      const neckOf = name => {
        const { points, head: [, , , , hx, hy] } = data.bodies[name], [mx, my] = data.head.middle, [p, q, r, s, x, y] = bones(points, live, null, null, 1).subarray(6, 12);
        return [p, q, r, s, x + p * (hx - mx) + q * (hy - my), y + r * (hx - mx) + s * (hy - my)];
      };
      const legs = strength => {                       // his own, or already those of the whole figure that he turns into
        for (const [name, much] of [[base.before, gone], [base.now, come]]) {
          if (data.bodies[name]?.leg) { strides(name, much * strength); continue; }
          if (!name) brush.put(nets.legs, flow(nets.legs.skin, bent('free')), strength, 0, nets.legs.thigh.map(v => mix(much, Math.max(much, late), v)));
          else brush.put(nets.bodies[name], flow(nets.bodies[name].skin, all(name)), much * strength, 0, nets.bodies[name].low, true);
        }
      };
      // His head throws a soft shadow on collar and jacket.
      const headShadow = strength => {
        shape();
        const { chin } = nets.head, xs = chin.map(i => places[i * 2]), low = Math.max(...chin.map(i => places[i * 2 + 1])), from = Math.min(...xs), wide = (Math.max(...xs) - from) / 2 + 12;
        brush.put(nets.floor, (x, y) => { spot.x = from - 12 + wide * (1 + x); spot.y = low - 62 + y * 84; }, .2 * strength, ON_HIM);
      };
      const upperPart = (names, strength) => {          // head and arms. names: which arms, and how strong each is
        for (const [side, much] of names) if (behind(side)) drawArm(side, much * strength);
        headShadow(strength);
        necks(brush, strength * (necked(now) ? necked(before) ? 0 : old : necked(before) ? 1 - old : 1), bent('free').subarray(6, 12));
        drawFace(brush, strength);
        wearing(brush, strength);
        for (const [side, much] of names) if (!behind(side)) drawArm(side, much * strength);
      };
      const loose = name => ['left', 'right'].filter(side => !inside(name, side));
      const whole = (name, strength) => {
        const own = data.bodies[name], joints = live.slice(), m = all(name);
        if (own.held) {                                 // a hand at his head goes where the head goes
          const start = ARM[own.held === 'L' ? 'left' : 'right'], [a, b, c, d, e, f] = m.slice(HEAD * 6);
          const there = i => { const x = own.points[i * 2], y = own.points[i * 2 + 1]; return [a * x + b * y + e, c * x + d * y + f]; }, [tx, ty] = there(start + 3);
          const close = 1 - ease(50, 190, hypot(tx - joints[start * 2 + 6], ty - joints[start * 2 + 7]));
          for (const i of [start + 2, start + 3]) { const [x, y] = there(i); joints[i * 2] = mix(joints[i * 2], x, close); joints[i * 2 + 1] = mix(joints[i * 2 + 1], y, close); }
          m.set(bones(own.points, joints, own.head, head, wider));
        }
        // The back of his head comes from where it was on the picture before.
        const made = nets.bodies[name], move = flow(made.skin, m), at = slide(carried[24].x, carried[25].x), goal = slide(own.head[0], own.head[1]);
        const [x, y] = at.map((v, i) => v - goal[i] + carried[BACK + i].x - own.back[i]), c = cos(head.roll) * head.size, d = sin(head.roll) * head.size, across = x * c - y * d, down = x * d + y * c;
        const place = made.thing ? unfolded(own, made, name === stance.now ? ease(0, 230, stance.age) + .1 * sin(clamp((stance.age - 150) / 300) * PI) : 1 - ease(0, 110, stance.age), move) : move;
        brush.put(made, (x, y, i) => { place(x, y, i); spot.x += across * made.back[i]; spot.y += down * made.back[i]; }, strength, 0, null, true);
        if (own.moved) drawFace(brush, strength, own);
        wearing(brush, strength);
      };
      // The umbrella opens at its stick, and the balloons grow out of his hand.
      const unfolded = ({ points, stick }, { thing }, open, move) => {
        const hx = points[(ARM.left + 3) * 2], hy = points[(ARM.left + 3) * 2 + 1], [ux, uy] = stick ? [stick[0] - hx, stick[1] - hy].map((v, _, all) => v / hypot(...all)) : [0, -1];
        const wide = mix(stick ? .13 : .04, 1, open), long = stick ? mix(1.1, 1, open) : wide;
        return (x, y, i) => {
          if (thing[i]) { const along = ((x - hx) * ux + (y - hy) * uy) * long, to = ((y - hy) * ux - (x - hx) * uy) * wide; x = hx + along * ux - to * uy; y = hy + along * uy + to * ux; }
          move(x, y, i);
        };
      };
      const stands = (name, strength) => {
        if (strength <= 0) return;
        if (!full(name)) legs(strength);
        top(name, strength);
        upperPart(loose(name).map(side => [side, 1]), strength);
      };
      shade(brush);
      if (standing(now) && (!old || standing(before))) {
        const far = data.bodies[now].far || old && data.bodies[before].far, front = data.bodies[now].far ? old : fresh;      // while he walks, one arm is behind him
        if (far) drawArm(far, 1, true);
        legs(full(now) ? full(before) ? 0 : old : full(before) ? fresh : 1);
        if (far) necks(brush, 1, neckOf(far === data.bodies[now].far ? now : before));
        if (old) top(before, old);
        top(now, fresh);
        upperPart(['left', 'right'].filter(side => !inside(now, side) || old && !inside(before, side)).map(side => [side, (inside(now, side) ? old : old && inside(before, side) ? fresh : 1) * (side === far ? front : 1)]), 1);
      } else if (standing(now)) {                       // back from a whole figure: he stands already, and it fades away over him
        stands(now, ease(0, 45, age));
        whole(before, 1 - ease(35, 125, age));
      } else {
        if (old && standing(before)) stands(before, old);
        if (old && !standing(before)) whole(before, old);
        whole(now, fresh);
      }
      brush.show(context, view, wide, high, fine, body);
      extras(context, view, wide);
    }

    // The soft shadow on the floor, weaker the higher he is.
    function shade(brush) {
      const feet = [LEG.left + 2, LEG.left + 3, LEG.right + 2, LEG.right + 3], xs = feet.map(i => live[i * 2]), low = Math.max(...feet.map(i => live[i * 2 + 1]));
      const from = Math.min(...xs, live[PELVIS * 2] - 60), to = Math.max(...xs, live[PELVIS * 2] + 60), up = clamp((FLOOR - 22 - low + body.hop) / 260);
      const wide = (to - from) / 2 + 52 + up * 20, middle = (from + to) / 2;
      brush.put(nets.floor, (x, y) => { spot.x = middle + x * wide; spot.y = FLOOR + y * 26; }, .34 * (1 - .72 * up) * (1 - offFloor), ON_FLOOR);
    }

    // ------------------------------------------------- something small around him, drawn over the finished picture

    let fx = { name: '', t: 0, gone: 0 }, leaving = null;
    function extras(context, [left, top, width], wide) {
      const now = state.fx || '';
      if (now !== fx.name) { if (fx.name) leaving = { ...fx, gone: time }; fx = { name: now, t: time, gone: 0 }; }
      if (leaving && time - leaving.gone > 900) leaving = null;
      if (still) return;
      for (const it of [leaving, fx]) {
        if (!it?.name || !EXTRAS[it.name]) continue;
        const k = wide / width, strength = it.gone ? 1 - ease(0, AT_HAND.has(it.name) ? 130 : 700, time - it.gone) : ease(0, 260, time - it.t);
        context.setTransform(k, 0, 0, k, -left * k, -top * k);
        context.globalAlpha = strength;
        context.lineCap = context.lineJoin = 'round';
        context.globalCompositeOperation = BEHIND.has(it.name) ? 'destination-over' : 'source-over';
        EXTRAS[it.name](context, (time - it.t) / 1000, {
          strength, head, gone: it.gone ? (time - it.gone) / 1000 : 0, hop: body.hop, drift: body.angle + wind.v * .008,
          hand: side => [live[(ARM[side] + 3) * 2], live[(ARM[side] + 3) * 2 + 1] - body.hop, live[(ARM[side] + 2) * 2], live[(ARM[side] + 2) * 2 + 1] - body.hop],
        });
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.globalCompositeOperation = 'source-over';
        context.globalAlpha = 1;
      }
    }

    // He is in this pose at once, with nothing on the way to it.
    function stepOn(name) {
      const { looks } = data.bodies[name];
      Object.assign(stance, { now: name, before: '', age: 1e9 });
      carried.forEach((c, i) => { c.x = frames[name][i]; c.v = 0; });
      for (const side of ['left', 'right']) arms[side] = arm(name + ':' + side);
      ['x', 'y'].forEach((axis, i) => { facing[axis].x = looks[i]; facing[axis].v = 0; });
    }

    return {
      step, draw,
      aim(next) { asked = next; settle(); },
      arrived: settle,
      // Straight to the pose, for visitors who switched motion off: he stands still and looks at them.
      jump() {
        const now = time;
        still = true;
        time = shift = aside = above = blinks = awakeUntil = 0;
        pace = tempo = 1;                       // at double speed these steps would be too long for his springs
        gaze = glance = [0, 0];
        wish = { at: null, last: -1e9 }; glimpse.until = 0; follows = false;
        nextShift = nextGlance = Infinity;
        for (let i = 0; i < 160; i++) { blinkAt = Infinity; step(16); }
        time = nextShift = nextGlance = blinkAt = now;
        lid = blinks = 0;
        since = now;
      },
      move(what, much) {
        still = false;
        wakeUp(600);
        if (what === 'nod') nodding.v -= much * 3.4;
        else if (what === 'shake') shaking = much / 1.9;
        else if (what === 'hop') leap ||= { t: 0, high: 36, times: much };
        else if (what === 'leap') leap = { t: 0, high: much, times: 1, soon: true };
        else if (what === 'clap') clapping = much;
        else if (what === 'wave') for (const side of much === 'both' ? ['left', 'right'] : [much]) waving[side] = waving[side + 'For'] = 1.45;
        else if (what === 'beat') for (const side of much === 'both' ? ['left', 'right'] : [much]) beats[side].v -= 3.4;
        else if (what === 'notice') { flash = Math.max(flash, 260); s.shrug.v += 2.6 * much; s.rise.v += 3 * much; nodding.v += 1.2 * much; }
        else if (what === 'dip') { s.crouch.v += 12 * much; nodding.v -= 1.6 * much; }
        else if (what === 'tap') { beats.left.v += 3 * much; nodding.v -= .35 * much; }
      },
      // Where the visitor points: for his eyes, for his body, and for his head, see around().
      look(x, y, turn, lift, at = null) {
        // Beside a conversation he looks at the visitor when the pointer goes behind him. His body is turned already, so his head turns
        // less, and he doesn't put it back: farther than this his neck leaves the collar.
        if (beside && at) {
          if (at[0] < -.35) x = y = turn = lift = 0, at = null;
          else x = Math.max(x, -.3), turn = Math.max(turn, 0), at = [clamp(at[0], -.15, .45), Math.max(at[1], -.08)];
        }
        gaze = [x, y]; aside = turn; above = lift;
        if (x || y) wakeUp(900);
        wish = { at, last: at ? time : -1e9 };
      },
      lean(x, y) { balance = [clamp(x, -1, 1), clamp(y, -1, 1)]; },
      ride(speed) { pull = clamp(speed, -7, 7); pulledAt = time; wakeUp(600); },
      hurry(times) { tempo = times; },
      swing(angle) { swings = angle ?? null; wakeUp(400); },
      fly(name, at) { flight = name ? { name, at } : null; wakeUp(400); },
      beside(on) { beside = on; if (on) glance = [0, 0], glimpse.until = 0; },
      point(place, side = [0, 0]) { target = place; targetSide = side; settle(); },
      // He walks so far to the left or to the right, in the pixels of his pictures. gone: how far he is.
      // board: he goes by skateboard. rolling: he comes in on it. leaving: he is on it at once, because there is no time to lose.
      stroll(far, done, { board, rolling, leaving } = {}) {
        if (far && board) {
          const way = far < 0 ? 'left' : 'right', name = 'skate-' + way;
          stroll = { board: name, way, far, rolling, ms: 420 + abs(far) / 1.7, t: 0, since: 0, gone: 0, done };
          settle();
          if (rolling || leaving) stepOn(name);
          return;
        }
        const steps = Math.max(1, Math.round(abs(far) / STEP + RAMP));
        stroll = far ? { way: far < 0 ? 'left' : 'right', start: .5, phase: .5, end: .5 + steps, step: abs(far) / (steps - RAMP), on: false, t: 0, gone: 0, done } : null;
        settle();
      },
      get gone() { return stroll?.gone ?? 0; },
      // The visitor does something, or his last movement is not over yet.
      get awake() { return time < awakeUntil || pace > 1.02; },
      get talks() { return speech.length > 0; },
      say(more) { speech.push(...more); speech = speech.slice(-70); if (speech[0]?.[2]) stress(speech[0][2]); },
      hush() { speech = []; spokenFor = 0; },
      // What is at this place: his hand, his hair, his face, his shoes or his jacket.
      partAt(x, y) {
        const at = i => [live[i * 2], live[i * 2 + 1] - body.hop], near = (i, far) => { const [a, b] = at(i); return hypot(a - x, b - y) < far; };
        const between = (i, k, far) => { const [a, b] = at(i), [c, d] = at(k), t = clamp(((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1)); return hypot(a + (c - a) * t - x, b + (d - b) * t - y) < far; };
        if (between(ARM.left + 2, ARM.left + 3, 58) || !POCKETS[stance.now] && between(ARM.right + 2, ARM.right + 3, 58)) return 'hand';
        const u = (x - head.x) / head.size, v = (y + body.hop - head.y) / head.size, c = cos(-head.roll), d = sin(-head.roll), hx = u * c - v * d, hy = u * d + v * c;
        if (abs(hx) < 178 && hy > -290 && hy < 170) return hy < -128 ? 'hair' : 'face';
        if (between(LEG.left + 2, LEG.left + 3, 60) || between(LEG.right + 2, LEG.right + 3, 60)) return 'shoes';
        if (between(NECK, PELVIS, 170) || between(ARM.left, ARM.left + 2, 60) || between(ARM.right, ARM.right + 2, 60)) return 'jacket';
        return between(LEG.left, LEG.left + 2, 80) || between(LEG.right, LEG.right + 2, 80) ? 'shoes' : '';
      },
      get head() { return [head.x, head.y - body.hop]; },
      // How far anything has moved since the last picture, in the pixels of his pictures. Then a small figure that only breathes is seldom drawn again.
      get moved() {
        if (fx.name || leaving || stroll || worn.leaves || speech.length || [eyes, mouth, stance, base, shown_].some(layer => layer.age < 200) || arms.left.next || arms.right.next) return 99;
        return posture().reduce((far, value, i) => Math.max(far, abs(value - drawn[i])), 0);
      },
    };
  }

  // Drawn in the pixels of his pictures. t is the time since it began, in seconds.
  const INK = '#183f42', shapes = {};
  function stamp(g, d, x, y, size, turn, fill, line = INK, wide = 2) {
    g.save();
    g.translate(x, y); g.rotate(turn); g.scale(size, size);
    const path = shapes[d] ||= new Path2D(d);
    if (fill) { g.fillStyle = fill; g.fill(path); }
    if (line) { g.strokeStyle = line; g.lineWidth = wide; g.stroke(path); }
    g.restore();
  }
  const HEART = 'M0 15C-5 11-24-2-13-12Q-6-18 0-10Q7-18 14-11C23-1 6 11 0 15Z', STAR = 'M0-17Q2-3 14 0Q2 3 0 17Q-3 3-14 0Q-2-3 0-17Z', NOTE = 'M-3 9V-15L13-19V5M-3-9L13-13', HEADS = 'M-3 9a4.6 3.6 0 1 1-9.2 0a4.6 3.6 0 1 1 9.2 0ZM13 5a4.6 3.6 0 1 1-9.2 0a4.6 3.6 0 1 1 9.2 0Z', ZED = 'M-13-13H13L-13 13H13', DROP = 'M0-13Q10 1 10 7A10 9 0 0 1-10 7Q-10 1 0-13Z';
  const BEHIND = new Set(['hearts', 'notes', 'gleam', 'confetti', 'rain', 'snow']);      // these are behind him. What is drawn first lies on top
  const AT_HAND = new Set(['spark', 'snap', 'steam', 'beam']);      // these are gone before his hand moves on
  const EXTRAS = {
    hearts(g, t, { strength }) {
      for (let i = 0; i < 4; i++) {
        const way = (t * .42 + i * .25) % 1, x = (i % 2 ? 765 : 262) + sin(t * 2.1 + i * 2) * 22;
        g.globalAlpha = strength * ease(0, .16, way) * (1 - ease(.62, 1, way));
        stamp(g, HEART, x, 560 - way * 330, 2.5 + (i % 3) * .7, sin(t * 1.7 + i) * .25, '#f4775e');
      }
    },
    notes(g, t, { strength }) {
      for (let i = 0; i < 4; i++) {
        const way = (t * .4 + i * .25) % 1, x = (i % 2 ? 790 : 236) + sin(t * 2.4 + i * 2) * 26;
        g.globalAlpha = strength * ease(0, .16, way) * (1 - ease(.62, 1, way));
        const put = (d, fill, line, wide) => stamp(g, d, x, 520 - way * 330, 3.1, sin(t * 2 + i) * .22, fill, line, wide), color = i % 2 ? '#ffc450' : '#58d2b7';
        for (const [line, wide] of [[color, 3.2], [INK, 5.6]]) { put(NOTE, null, line, wide); put(HEADS, line, line, wide - 3); }      // what comes first lies on top
      }
    },
    zzz(g, t, { strength, head }) {
      for (let i = 0; i < 3; i++) {
        const way = (t * .24 + i / 3) % 1;
        g.globalAlpha = strength * ease(0, .2, way) * (1 - ease(.7, 1, way));
        for (const [line, wide] of [[INK, 12], ['#8fe3d0', 6]]) stamp(g, ZED, head.x + 150 + way * 190 + sin(t * 1.5 + i) * 12, head.y - 170 - way * 170, 1.3 + way * 1.5, .16, null, line, wide);
      }
    },
    steam(g, t, { strength, hand }) {
      const [x, y] = hand('left');
      for (let i = 0; i < 3; i++) {
        const way = (t * .5 + i / 3) % 1;
        g.globalAlpha = strength * .62 * ease(0, .25, way) * (1 - ease(.5, 1, way));
        g.strokeStyle = '#a9b8b4'; g.lineWidth = 9;
        g.beginPath();
        for (let k = 0; k <= 8; k++) g.lineTo(x + 52 + (i - 1) * 24 + sin(k * .8 + t * 3 + i * 2) * 8, y - 62 - way * 80 - k * 7);
        g.stroke();
      }
    },
    spark(g, t, { strength, hand }) {
      const [x, y] = hand('left'), much = Math.min(1, t * 3), beat = 1 + sin(t * 5) * .06;
      for (let i = -2; i <= 2; i++) {
        const angle = i * .62 - PI / 2, from = 38 * beat, to = (38 + 30 * much) * beat;
        g.globalAlpha = strength;
        for (const [color, wide] of [[INK, 15], ['#ffc450', 8]]) {
          g.strokeStyle = color; g.lineWidth = wide;
          g.beginPath(); g.moveTo(x + cos(angle) * from, y + sin(angle) * from); g.lineTo(x + cos(angle) * to, y + sin(angle) * to); g.stroke();
        }
      }
    },
    gleam(g, t, { strength }) {
      for (const [x, y, size, late] of [[262, 300, 3.4, 0], [782, 230, 4.2, .35], [800, 520, 2.6, .7]]) {
        const way = (t * .55 + late) % 1;
        g.globalAlpha = strength * ease(0, .2, way) * (1 - ease(.55, .95, way));
        stamp(g, STAR, x, y, size * (.6 + ease(0, .3, way) * .5), t * .5, '#ffc450');
      }
    },
    stars(g, t, { strength, head }) {
      for (let i = 0; i < 5; i++) {
        const angle = t * 3.2 + i * 2 * PI / 5, deep = sin(angle);
        g.globalAlpha = strength * (.55 + .45 * deep);
        stamp(g, STAR, head.x + cos(angle) * 190, head.y - 275 + deep * 34, 1.5 + deep * .5, t * 2, i % 2 ? '#ffc450' : '#58d2b7');
      }
    },
    confetti(g, t, { strength }) {
      for (let i = 0; i < 34; i++) {
        const way = (t * (.3 + (i % 5) * .035) + i * .137) % 1, x = (i * 167.3) % 1000 + sin(t * 2 + i) * 26 + 10;
        g.globalAlpha = strength * ease(0, .06, way) * (1 - ease(.8, 1, way));
        g.save(); g.translate(x, way * 1400); g.rotate(t * 3 + i); g.scale(1, cos(t * 5 + i));
        g.fillStyle = ['#ffc450', '#58d2b7', '#f4775e', '#fff4d8', '#0b7a6c'][i % 5]; g.fillRect(-11, -7, 22, 14); g.restore();
      }
    },
    drops(g, t, { strength, head }) {
      for (const [x, late] of [[-150, 0], [150, .5]]) {
        const way = (t * .6 + late) % 1;
        g.globalAlpha = strength * ease(0, .2, way) * (1 - ease(.7, 1, way));
        stamp(g, DROP, head.x + x + sign(x) * way * 26, head.y - 110 + way * 150, 1.5 + ease(0, .3, way) * .5, 0, '#9be4f2');
      }
    },
    rain(g, t, { strength }) {
      g.strokeStyle = '#5fb6c9'; g.lineWidth = 7;
      for (let i = 0; i < 22; i++) {
        const way = (t * (1.1 + (i % 4) * .13) + i * .271) % 1, x = (i * 211.7) % 1040;
        g.globalAlpha = strength * .75 * (1 - ease(.86, 1, way));
        g.beginPath(); g.moveTo(x, way * 1430); g.lineTo(x - 9, way * 1430 + 46); g.stroke();
      }
    },
    snow(g, t, { strength }) {
      g.fillStyle = '#fff'; g.strokeStyle = '#8fb6b9'; g.lineWidth = 3;
      for (let i = 0; i < 20; i++) {
        const way = (t * (.17 + (i % 4) * .03) + i * .271) % 1;
        g.globalAlpha = strength * (1 - ease(.86, 1, way));
        g.beginPath(); g.arc((i * 211.7) % 1040 + sin(t + i) * 30, way * 1420, 7 + i % 3 * 3, 0, 7); g.fill(); g.stroke();
      }
    },
    snap(g, t, { strength, hand }) {
      const [x, y] = hand('left'), way = (t * 1.6) % 1.6;
      if (way > 1) return;
      g.globalAlpha = strength * (1 - ease(.4, 1, way));
      for (let i = 0; i < 6; i++) {
        const angle = i * PI / 3 + .3, from = 30 + way * 40, to = from + 26 * (1 - way);
        for (const [color, wide] of [[INK, 14], ['#ffc450', 7]]) { g.strokeStyle = color; g.lineWidth = wide; g.beginPath(); g.moveTo(x + cos(angle) * from, y - 6 + sin(angle) * from); g.lineTo(x + cos(angle) * to, y - 6 + sin(angle) * to); g.stroke(); }
      }
    },
    // The light of the torch in his left hand, and the flash of his camera.
    beam(g, t, { hand, strength }) {
      const [tx, ty, wx, wy] = hand('left'), angle = atan2(ty - wy, tx - wx) - .06, x = tx + cos(angle) * 46, y = ty + sin(angle) * 46;
      g.save(); g.translate(x, y); g.rotate(angle);
      const light = g.createLinearGradient(0, 0, 300, 0);
      for (const [at, much] of [[0, .82], [.35, .38], [1, 0]]) light.addColorStop(at, `rgba(255, 238, 178, ${much})`);
      g.globalAlpha = strength * (.92 + .08 * sin(t * 31) * sin(t * 7)); g.fillStyle = light;
      g.beginPath(); g.moveTo(0, -34); g.lineTo(300, -132); g.lineTo(300, 132); g.lineTo(0, 34); g.fill();
      g.restore();
    },
    flash(g, t) {
      const way = t / .36, x = 552, y = 650, light = g.createRadialGradient(x, y, 0, x, y, 330);
      if (way > 1) return;
      g.globalAlpha = 1 - ease(.3, 1, way);
      for (const [at, much] of [[0, 1], [.3, .8], [1, 0]]) light.addColorStop(at, `rgba(255, 249, 226, ${much})`);
      g.fillStyle = light; g.fillRect(x - 330, y - 330, 660, 660);
      for (const [size, color] of [[11 + way * 6, '#ffd766'], [6.5 + way * 5, '#ffffff']]) stamp(g, STAR, x, y, size, .2 + way * .5, color, null);
    },
    // Three balls go from hand to hand. Each one is thrown when the last one is at the top.
    balls(g, t, { hand, gone, strength }) {
      const [ax, ay] = hand('left'), [bx, by] = hand('right');
      g.globalAlpha = gone ? strength * (1 - ease(0, .35, gone)) : strength;
      for (let i = 0; i < 3; i++) {
        const round = t * 1.1 + i / 3, way = round % 1, back = Math.floor(round) % 2, along = clamp((way - .12) / .88);
        const x = mix(back ? bx : ax, back ? ax : bx, along), y = mix(back ? by : ay, back ? ay : by, along) - 34 - 4 * along * (1 - along) * (back ? 620 : 700);
        g.fillStyle = ['#ffc450', '#129383', '#fff1cf'][i]; g.strokeStyle = INK; g.lineWidth = 9;
        g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill(); g.stroke();
      }
    },
    // A little bird comes to his finger, looks around and flies on.
    bird(g, t, { hand, gone, strength }) {
      const [tx, ty] = hand('left'), k = 4.1, sits = t > 1.25 && !gone, way = gone ? ease(0, .9, gone) : 1 - ease(0, 1.25, t);
      const x = tx + 4 + (gone ? -way * 300 : sin(way * PI * 1.4) * 90), y = ty - 52 - way * (gone ? 420 : 800), flap = sits ? 0 : sin(t * 26);
      const side = -1, peck = sits ? sin(t * 2.3) * .06 + (sin(t * 1.1) > .8 ? .16 : 0) : -.12;
      g.globalAlpha = gone ? strength : ease(0, .3, t);
      const part = (d, fill, line = INK, wide = 2.4) => { const path = shapes[d] ||= new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(path); } if (line) { g.strokeStyle = line; g.lineWidth = wide; g.stroke(path); } };
      const wing = (d, fill, turn, line, wide) => { g.save(); g.rotate(turn); part(d, fill, line, wide); g.restore(); };
      g.save();
      g.translate(x, y); g.rotate(peck * side); g.scale(k * side, k);
      if (sits) part('M0 10L1 16L5 16M7 9L8 15L12 15', null, '#825323', 2.3);
      wing('M2 3Q-13-15-7-26Q4-18 6-4Z', '#e6a236', sits ? -.8 : flap * .6);
      part('M-9 1L-24 5L-16 9L-21 15L-3 9Z', '#238a86');
      part('M-7 4Q-4-13 6-13Q15-13 15-4Q16 13 3 13Q-8 13-12 6Z', '#58d2b7');
      part('M-6 8Q4 9 11-3L14-3Q14 10 5 11Q-1 12-6 8Z', '#ffdb76', null);
      part('M14-6L23-2L14 0Z', '#ffc055', '#193d40', 1.8);
      g.fillStyle = '#142b2c'; g.beginPath(); g.arc(9, -7, 2.4, 0, 7); g.fill();
      wing('M1 3Q-12 9-17-1Q-25-8-22-18Q-8-16 1 3Z', '#078780', sits ? -.72 : flap * .8);
      g.restore();
    },
  };

  // ---------------------------------------------------------------- reactions

  // The pose after a step of a reaction, and the short movements that begin with it.
  function read(state, words) {
    const next = { ...state }, moves = [];
    for (const word of words.split(' ')) {
      const [name, value] = word.split(':');
      if (word === 'face') next.eyes = next.mouth = '';
      else if (word === 'stand') Object.assign(next, STAND, { head: '' });
      else if (name === 'arms') Object.assign(next, { body: '', left: REST.left, right: REST.right });
      else if (name === 'pose') next.body = value === 'none' ? '' : value;
      else if (name === 'left' || name === 'right') Object.assign(next, { [name]: value, body: '' });
      else if (['eyes', 'mouth', 'fx', 'head', 'wear'].includes(name)) next[name] = value === 'none' ? '' : value;
      else if (name in STAND) next[name] = Number(value);
      else if (value) moves.push([name, /\d/.test(value) ? Number(value) : value]);
    }
    return [next, moves];
  }

  // The letters as movements of the mouth: which one, how long, and how much the head and the hands go with it. As with people, the
  // lips skip most consonants: they are ready for the vowel that comes, or stay at the one before. About six movements in a second.
  const SLOWLY = 1.45, VOWELS = new Set(['open', 'round', 'small']);
  function mouths(text) {
    const list = [];
    let rest = text.toLowerCase(), stressed = 1;
    while (rest) {
      const hit = letters.find(([l]) => rest.startsWith(l)), last = list.at(-1);
      if (!hit) stressed = stressed || (/^\s[^\s]{6}/.test(rest) && Math.random() < .5 ? .55 : 0);
      else if (last?.[0] === hit[1]) last[1] += hit[2] / 2;
      else if (hit[1] === 'half' && last && !stressed && !['closed', 'pause'].includes(last[0])) last[1] += hit[2] / 2;
      else if (last?.[0] === 'half' && VOWELS.has(hit[1])) { last[0] = hit[1]; last[1] = hit[2] + last[1] / 2; }
      else { list.push([hit[1], hit[2], stressed]); stressed = hit[1] === 'closed' && hit[2] > 150 ? 1 : 0; }
      rest = rest.slice(hit ? hit[0].length : 1);
    }
    return list.map(([mouth, ms, much]) => [mouth, ms * SLOWLY, much]);
  }

  const mounted = new Set();
  function mount(host, { fine = false, above = 0 } = {}) {
    const canvas = document.createElement('canvas'), context = canvas.getContext('2d'), view = [VIEW[0], VIEW[1] - above, VIEW[2], VIEW[3] + above];
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = `display:block;top:auto;width:100%;height:auto;aspect-ratio:${view[2]}/${view[3]};pointer-events:none`;
    host.append(canvas);
    const amr = figure();
    let home = 'rest', playing = '', run = 0, disposed = false, frame = 0, last = 0, cost = 0, slow = 0, sharp = 3, stepTimer, finishPlay, held = false, goOn, seen, size = 1, moveOn;
    const shown = new Promise(done => { seen = done; });

    function tick(now) {
      frame = 0;
      if (disposed || !data) return;
      const gap = now - last, wide = Math.round(canvas.clientWidth * Math.min(sharp, devicePixelRatio || 1) * size);
      if (!wide) return;
      if (!quiet()) {
        refresh();
        // A calm breath needs fewer pictures than a movement. A slow device gets time for the rest of the page, and fewer pixels.
        if (gap < Math.max(playing || amr.awake ? 7 : 24, cost * 1.4)) return;
        for (let left = Math.min(gap, 160); left > 0; left -= 8) amr.step(Math.min(8, left));
        moveOn?.(amr.gone);
      }
      last = now;
      const high = Math.round(wide * view[3] / view[2]);
      if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; }
      else if (!quiet() && amr.moved * wide / view[2] < .3) return;      // nobody would see a difference
      const start = performance.now();
      amr.draw(context, view, wide, high, fine);
      seen();
      const spent = performance.now() - start;
      cost = mix(cost, spent, .15);
      slow = spent > 20 ? slow + 1 : Math.max(0, slow - 2);              // the first picture alone always takes longer
      if (slow > 15 && sharp > 1) { sharp = Math.max(1, Math.min(sharp, devicePixelRatio || 1) / 1.5); slow = 0; }
    }
    const refresh = () => { frame ||= requestAnimationFrame(tick); };
    function aim(state) {
      amr.aim(state);
      if (quiet()) amr.jump();
      refresh();
    }

    function cancelPlay() {
      clearTimeout(stepTimer);
      if (moveOn) { moveOn = undefined; amr.stroll(0); }
      finishPlay?.(false);
      finishPlay = goOn = undefined;
    }
    // While a finger rests on him, he stays in the main pose of the reaction.
    function hold(on) {
      held = on;
      if (!on) { const next = goOn; goOn = undefined; next?.(); }
    }
    function rest() {
      if (quiet()) { playing = ''; aim(home === 'rest' || !has(home) ? REST : read(REST, data.reactions[home].steps[0][1])[0]); } else play(home);
    }
    // Where he stands from now on: beside a conversation, or anywhere else.
    function beside(on) {
      const next = on && has('beside') ? 'beside' : 'rest';
      if (next === home) return;
      home = next;
      amr.beside(home === 'beside');
      if (home === 'beside') bring([home], fine);
      if (!playing) rest();
    }
    function play(name, rounds = Infinity) {
      const id = ++run, reaction = data?.reactions[name];
      cancelPlay();
      if (disposed) return Promise.resolve(false);
      if (!reaction) { rest(); return Promise.resolve(false); }
      playing = name === 'rest' || name === home ? '' : name;
      if (playing && !ready(name)) bring([name], fine);        // for the next time
      const { steps, end, loop = null, still = 0, mixed, pace } = reaction, talks = amr.talks, quick = mixed || pace === 'calm' ? 1 : talks ? TALKING : BRISK;
      // Quickly to the main pose, and then there is time: when each step comes, and how fast he moves then.
      const main = steps[still][0], later = quick === 1 || talks || pace === 'steady' ? 1 : LATER, at = time => Math.min(time, main) / quick + Math.max(0, time - main) * later;
      let now = { ...REST, busy: !!playing };
      const poses = steps.map(([, words], i) => { const [next, moves] = read(now, words); if (!mixed || !i) now = next; return [next, moves]; });
      return new Promise(done => {
        finishPlay = done;
        const finish = () => { finishPlay = undefined; done(true); if (id === run) rest(); };
        if (quiet()) {                 // one still picture for visitors who switched motion off
          aim(poses[still][0]);
          stepTimer = setTimeout(finish, 1600);
          return;
        }
        const show = i => {
          const [state, moves] = poses[i], final = i === steps.length - 1;
          amr.hurry(i > still ? Math.min(quick, AWAKE) : playing ? quick : 1);
          aim(state);
          for (const [what, much] of moves) amr.move(what, much);
          const after = () => {
            if (held && i === still) goOn = after;
            else if (mixed && loop !== null) {             // the steps of talking and of standing around come in any order
              let next = loop + Math.floor(Math.random() * (steps.length - loop));
              if (next === i) next = next + 1 < steps.length ? next + 1 : loop;
              show(next);
            } else if (!final) show(i + 1);
            else if (loop !== null && --rounds > 0) show(loop);
            else finish();
          };
          stepTimer = setTimeout(after, at(final ? end : steps[i + 1][0]) - at(steps[i][0]));
        };
        show(0);
      });
    }

    // He walks so far, in pixels of the screen, or he takes his skateboard. For every picture move() is told how far he is.
    function walk(far, move, { board = false, rolling = false, leaving = false } = {}) {
      const scale = canvas.clientWidth / view[2];
      if (disposed || quiet() || !data || !there('walk') || !(abs(far) > 60 * scale)) { move(far); return Promise.resolve(true); }
      const id = ++run;
      cancelPlay();
      playing = 'walk';
      return new Promise(done => {
        finishPlay = done;
        aim({ ...REST, busy: true });
        amr.hurry(AWAKE);
        moveOn = gone => move(gone * scale);
        amr.stroll(far / scale, () => { moveOn = finishPlay = undefined; move(far); done(true); if (id === run) rest(); }, { board: board && there('skate'), rolling, leaving });
        refresh();
      });
    }

    function say(text) {
      if (quiet() || !data) return 0;
      const list = mouths(text);
      amr.say(list);
      return list.reduce((sum, [, ms]) => sum + ms, 0);
    }
    function onPicture(x, y) {
      const r = canvas.getBoundingClientRect(), scale = r.width / view[2];
      return [(x - r.left) / scale + view[0], (y - r.top) / scale + view[1], scale];
    }
    const partAt = (x, y) => canvas.clientWidth ? amr.partAt(...onPicture(x, y)) : '';
    function look(x, y) {
      if (quiet()) return;
      const [px, py, scale] = onPicture(x, y), [hx, hy] = amr.head, dx = (px - hx) * scale, dy = (py - hy) * scale, near = Math.max(18, 70 * scale), much = playing ? .4 : 1;
      amr.look(clamp(dx / near / 2, -1, 1), clamp(dy / near / 2, -1, 1), clamp(dx / 700, -.55, .55) * much, clamp(-dy / 900, -.45, .35) * much, toPlane(dx, dy));
    }
    // How far he turns his head to look at a place that is so far from it on the screen. See around().
    function toPlane(dx, dy) {
      const far = (d, half, most) => { const more = Math.max(0, abs(d) - 16); return sign(d) * Math.min(1, most * more / (more + half)); };
      return [far(dx, 230, 1.3), far(dy, 280, 1.25)];
    }
    // His finger follows this place on the screen, as long as he points. Without a place it goes back to where it was drawn.
    function point(x, y) {
      if (x == null) amr.point(null);
      else {
        const [px, py, scale] = onPicture(x, y), [hx, hy] = amr.head;
        amr.point([px, py], toPlane((px - hx) * scale, (py - hy) * scale));
      }
      refresh();
    }
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refresh);
    watch?.observe(canvas);
    function motionChanged() {
      ++run;
      cancelPlay();
      amr.hush();
      amr.look(0, 0, 0, 0);
      rest();
    }
    const arrived = () => { amr.arrived(); if (quiet()) amr.jump(); refresh(); };
    mounted.add(arrived);
    reduced.addEventListener?.('change', motionChanged);
    window.addEventListener('amr:still', motionChanged);
    motionChanged();
    return {
      play, hold, say, look, point, partAt, shown, walk, beside,
      get playing() { return playing; },
      // Can he walk now? Otherwise walk() puts him there at once.
      get walks() { return !disposed && !quiet() && !!data && there('walk'); },
      glanceAway: () => amr.look(0, 0, 0, 0),
      lean: (x, y) => { if (!quiet()) amr.lean(x, y); },
      ride: speed => { if (!quiet()) { amr.ride(speed); refresh(); } },
      swing: angle => { amr.swing(angle); refresh(); },
      fly: (name, at) => { amr.fly(name, at); refresh(); },
      nudge: (what, much) => { if (!quiet()) { amr.move(what, much); refresh(); } },
      enlarge: times => { size = times; refresh(); },
      rest: () => { ++run; cancelPlay(); rest(); },
      hush: () => amr.hush(),
      destroy: () => { disposed = true; mounted.delete(arrived); reduced.removeEventListener?.('change', motionChanged); window.removeEventListener('amr:still', motionChanged); ++run; cancelPlay(); cancelAnimationFrame(frame); watch?.disconnect(); canvas.remove(); },
    };
  }

  window.AmrParts = Object.freeze({ load, has, ready, bring, mount, figure, read, VIEW, REST, EXTRAS: Object.keys(EXTRAS) });
})();
