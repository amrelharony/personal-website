/* Amr in motion.
 *
 * His body, his arms and his face are drawings, and each of them lies on a fine net that bends. So an arm turns in the
 * shoulder, the elbow and the wrist, the chest breathes, and the head turns. Springs lead from one pose to the next:
 * the upper arm goes first, the forearm and the hand follow.
 *
 * The folder Assets/amr-200 holds
 *   body.webp    three bodies and the left arm in twelve poses. The right arm is the left one mirrored
 *   face.webp    the head in eight directions, eyes, brows, noses and mouths
 *   parts.json   where everything is, the joints of the arms, and the reactions
 *
 *   await AmrParts.load()              true when he can move, false if the pictures or WebGL are missing
 *   AmrParts.has('hello')              true when this reaction can play
 *   AmrParts.reactionFor('wave')       the reaction for one of the names in Js/amr-sprite.js, here 'hello'.
 *                                      '200:tap' is the reaction 'tap' itself
 *   const amr = AmrParts.mount(host, { view: 'wide' })      the full body in both views, see VIEWS
 *   amr.play('hello')                  resolves to true at the end, or to false if something newer took over
 *   amr.play('tap', 4)                 a reaction that repeats ends after so many rounds. Without a number it goes on
 *   amr.say('Hello there')             he speaks these letters. Call it for every piece of the answer
 *   amr.look(x, y)                     eyes and head follow a point on the screen while he rests
 *   amr.partAt(x, y)                   'hair', 'face', 'hand', 'jacket' or 'shoes', or '' beside him
 *   amr.rest(), amr.hush(), amr.destroy()
 *
 * A reaction is a list of steps, and a step lists only what changes:
 *   left:wave right:explain            a pose of an arm. 'hang' and, on the right, 'pocket' are the poses at rest
 *   arms:folded                        both arms. 'arms:rest' brings them back
 *   eyes-smile brows-up mouth-grin nose-laugh head-left      parts of the face. 'face' takes them away
 *   tilt:4 yaw:.4 pitch:-.3            the head: degrees, then parts of a turn to his left and up
 *   lean:2 twist:.5 sway:1 crouch:.4 rise:1 shrug:1 bow:1    how he stands. 'stand' takes these and the head back
 *   nod:1 shake:2 hop:1 wave:left beat:right                 a short movement on top of everything else */
(() => {
  'use strict';
  if (window.AmrParts) return;
  const FOLDER = new URL('/Assets/amr-200/', document.baseURI);
  const VERSION = '5';                 // raise this whenever a file in the folder changes: Assets are cached for a year
  const VIEWS = {                      // the part of his 192 x 256 stage to show: left, top, width, height
    figure: [0, 0, 192, 256],
    wide: [-35, 0, 260, 256],          // with room for both arms stretched out
  };
  // All places below are pixels of the drawings, which are 1200 x 1800. The stage is only for the views.
  const UNIT = 6.643, MIDDLE = 601.5, FLOOR = 1669;
  const drawnX = x => (x - 95) * UNIT + MIDDLE, drawnY = y => FLOOR - (249 - y) * UNIT;
  const NECK = [597, 598], FACE = [583, 330], SHOULDER = 668, HIPS = 1060;
  const TURNS = {                      // the directions of the head: to his left or right, up or down
    'head-front': [0, 0], 'head-left': [-1, 0], 'head-far-left': [-2, 0], 'head-right': [1, 0], 'head-far-right': [2, 0],
    'head-up': [0, 1], 'head-laugh': [0, .8], 'head-down': [0, -1],
  };
  const ROUND = ['head-far-left', 'head-left', 'head-front', 'head-right', 'head-far-right'];
  const STAND = { tilt: 0, yaw: 0, pitch: 0, lean: 0, twist: 0, sway: 0, crouch: 0, rise: 0, shrug: 0, bow: 0 };
  const REST = { left: 'hang', right: 'pocket', folded: false, head: 'head-front', eyes: '', brows: '', nose: '', mouth: '', ...STAND };
  const SPRINGS = { tilt: [9, .75], yaw: [9, .85], pitch: [10, .8], lean: [7, .8], twist: [7, .8], sway: [3.6, 1], crouch: [15, .62], rise: [9, .8], shrug: [13, .7], bow: [8, .9] };
  const FACE_PARTS = { nose: 110, mouth: 110, eyes: 60, brows: 130 };       // how long a new one takes to appear, in ms
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const quiet = () => reduced.matches || !!navigator.connection?.saveData;
  const file = name => new URL(name + '?v=' + VERSION, FOLDER).href;
  const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
  const ease = (from, to, x) => { const t = clamp((x - from) / (to - from)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const { sin, cos, PI, hypot, atan2, abs, sign } = Math;
  let data, pictures, poses, nets, letters, pending, complete = false;

  // ---------------------------------------------------------------- the pictures

  function load() {
    pending ||= (async () => {
      const answer = await fetch(file('parts.json'));
      if (!answer.ok) throw 0;
      const json = await answer.json();
      const images = await Promise.all(Object.values(json.files).map(({ name }) => {
        const image = new Image();
        image.src = file(name);
        return image.decode().then(() => image);
      }));
      data = json;
      pictures = Object.fromEntries(Object.keys(json.files).map((key, i) => [key, images[i]]));
      letters = Object.entries(json.speech).flatMap(([mouth, { of, ms }]) => of.split(' ').map(l => [l, mouth, ms])).sort((a, b) => b[0].length - a[0].length);
      measure();
      if (!paint()) throw 0;
      return complete = true;
    })().catch(() => { data = pending = undefined; return false; });
    return pending;
  }
  const has = name => complete && !!data.reactions[name];
  const reactionFor = old => old.startsWith('200:') ? old.slice(4) :
    complete && Object.keys(data.reactions).find(name => data.reactions[name].replaces === old) || '';

  // A net over one drawing: where its knots are in the drawing and in the sheet.
  function net(sheet, [u, v, wide, high], x, y, width, height, size) {
    const across = Math.max(1, Math.round(width / size)), down = Math.max(1, Math.round(height / size));
    const knots = new Float32Array((across + 1) * (down + 1) * 4), order = [];
    let k = 0;
    for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
      knots.set([x + width * i / across, y + height * j / down, u + wide * i / across, v + high * j / down], k);
      k += 4;
      if (i < across && j < down) {
        const a = j * (across + 1) + i, b = a + across + 1;
        order.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    return { sheet, knots, order, first: 0 };
  }

  // The lengths and angles of an arm from its joints. The angles go on counting where the arm swings outwards,
  // so that a hand on its way up takes the way beside the body, and a hand on its way to the chest the one in front of it.
  function pose([shoulder, elbow, wrist, tip], arm, { out, late, touch, near = .24 }) {
    const upper = atan2(elbow[1] - shoulder[1], elbow[0] - shoulder[0]);
    const fore = atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]), hand = atan2(tip[1] - wrist[1], tip[0] - wrist[0]);
    const turn = 2 * PI, raised = out && fore < 1 ? fore + turn : fore;
    return {
      arm, late, touch, near, shoulder, elbow, wrist, tip,
      upper: upper < -PI / 2 ? upper + turn : upper, fore: raised, hand: ((hand - fore + 3 * PI) % turn) - PI,
      upperLong: hypot(elbow[0] - shoulder[0], elbow[1] - shoulder[1]), foreLong: hypot(wrist[0] - elbow[0], wrist[1] - elbow[1]),
    };
  }
  function measure() {
    const { scale, bodies, arms, sprites } = data, all = [];
    const add = made => { all.push(made); return made; };
    nets = {}; poses = {};
    for (const [name, { at, from: [x, y] }] of Object.entries(bodies)) nets[name] = add(net('body', at, x, y, at[2] / scale, at[3] / scale, 30));
    for (const [name, { joints, edge, upper, ...more }] of Object.entries(arms)) {
      const p = poses[name] = pose(joints, name, more), cut = ({ at, from: [x, y] }, part) => {
        const made = add(net('body', at, x, y, at[2] / scale, at[3] / scale, 15));
        return Object.assign(made, { weights: weights(made.knots, p, edge, part) });
      };
      nets[name] = cut(arms[name], upper && 'fore');
      nets[name].under = upper && cut(upper, 'upper');     // the upper arm behind the hand
    }
    for (const [name, { arm, joints, ...more }] of Object.entries(data.poses)) poses[name] = pose(joints, arm, more);
    const { scale: size, from: [fx, fy], to: [tx, ty] } = data.head;
    for (const [name, { at, stage: [x, y, w, h] }] of Object.entries(sprites))
      nets[name] = add(net('face', at, tx + (x - fx) * size, ty + (y - fy) * size, w * size, h * size, 30));
    let count = 0;
    for (const made of all) { made.first = count; count += made.order.length; }
    nets.order = new Uint16Array(count);
    for (const made of all) nets.order.set(made.order, made.first);
  }

  // How far every knot of an arm belongs to the forearm, to the hand, and how firmly the sleeve sits on the shoulder.
  function weights(knots, p, edge, part) {
    const { shoulder: s, elbow: e, wrist: w, tip } = p, result = new Float32Array(knots.length / 4 * 3);
    const line = (a, b) => { const long = hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / long, (b[1] - a[1]) / long]; };
    const upper = line(s, e), fore = line(e, w), hand = line(w, tip);
    const middle = (a, b) => { const long = hypot(a[0] + b[0], a[1] + b[1]) || 1; return [(a[0] + b[0]) / long, (a[1] + b[1]) / long]; };
    const bend = middle(upper, fore), turn = middle(fore, hand);
    // Where the forearm lies over the upper arm, its edge parts the two. Else the line that halves the angle of the elbow does.
    edge ||= [[e[0] - bend[1] * 400, e[1] + bend[0] * 400], [e[0] + bend[1] * 400, e[1] - bend[0] * 400]];
    for (let i = 0, j = 0; i < knots.length; i += 4, j += 3) {
      const x = knots[i], y = knots[i + 1];
      let near = 1e9, side = 0;
      for (let k = 1; k < edge.length; k++) {
        const [ax, ay] = edge[k - 1], [bx, by] = edge[k], dx = bx - ax, dy = by - ay;
        const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)), away = hypot(x - ax - t * dx, y - ay - t * dy);
        if (away < near) { near = away; side = sign(dx * (y - ay) - dy * (x - ax)); }
      }
      const soft = clamp(52 - hypot(x - e[0], y - e[1]) * .5, 7, 42);
      result[j] = part ? Number(part === 'fore') : ease(-soft, soft, near * side);
      result[j + 1] = ease(-14, 16, (x - w[0]) * turn[0] + (y - w[1]) * turn[1]) * (result[j] > .5 ? 1 : 0);
      result[j + 2] = ease(-25, 75, (x - s[0]) * upper[0] + (y - s[1]) * upper[1]);
    }
    return result;
  }

  // ---------------------------------------------------------------- the painter: one hidden WebGL canvas for every Amr on the page

  let painter, nextTry = 0;
  function paint() {
    if (painter || performance.now() < nextTry) return painter;
    nextTry = performance.now() + 2000;
    const canvas = document.createElement('canvas'), wish = { alpha: true, antialias: false, depth: false, stencil: false };
    const gl = canvas.getContext('webgl2', wish) || canvas.getContext('webgl', wish);
    if (!gl) return;
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, `
      attribute vec4 knot; uniform vec4 view; uniform vec2 size; varying vec2 at;
      void main() { at = knot.zw / size; gl_Position = vec4((knot.xy - view.xy) * view.zw + vec2(-1., 1.), 0., 1.); }`],
    [gl.FRAGMENT_SHADER, `
      precision highp float; uniform sampler2D sheet; uniform vec2 size; uniform float strength, shadow; varying vec2 at;
      void main() {
        if (shadow == 0.) { gl_FragColor = texture2D(sheet, at, -.4) * strength; return; }
        float dark = 0.; vec2 far = 6. / size;
        for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) dark += texture2D(sheet, at + far * vec2(float(i), float(j)), 2.).a;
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
    const place = Object.fromEntries(['view', 'size', 'strength', 'shadow'].map(name => [name, gl.getUniformLocation(program, name)]));
    const textures = {}, even = n => (n & (n - 1)) === 0;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    for (const [name, image] of Object.entries(pictures)) {
      const { width, height } = image;
      gl.bindTexture(gl.TEXTURE_2D, textures[name] = gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      const small = gl.texStorage2D || even(width) && even(height);
      if (small) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, small ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, nets.order, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    const knot = gl.getAttribLocation(program, 'knot');
    gl.enableVertexAttribArray(knot);
    gl.enable(gl.BLEND);
    canvas.addEventListener('webglcontextlost', () => { painter = undefined; });      // the next picture starts on a new canvas
    let knots = new Float32Array(4 * 16384), used = 0, calls = [];
    return painter = {
      // Every knot of the net goes where move(x, y, number) puts it, and move leaves the place in spot.
      put(made, move, strength = 1, shadow = 0) {
        if (!made || strength <= 0) return;
        const { knots: from } = made, start = used;
        if (used + from.length > knots.length) { const more = new Float32Array(knots.length * 2); more.set(knots); knots = more; }
        for (let i = 0; i < from.length; i += 4) {
          move(from[i], from[i + 1], i >> 2);
          knots[used++] = spot.x; knots[used++] = spot.y; knots[used++] = from[i + 2]; knots[used++] = from[i + 3];
        }
        calls.push([made, start, strength, shadow]);
      },
      show(context, [left, top, width, height], wide, high) {
        if (canvas.width < wide || canvas.height < high) { canvas.width = Math.max(canvas.width, wide); canvas.height = Math.max(canvas.height, high); }
        gl.viewport(0, canvas.height - high, wide, high);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform4f(place.view, drawnX(left), drawnY(top), 2 / (width * UNIT), -2 / (height * UNIT));
        gl.bufferData(gl.ARRAY_BUFFER, knots.subarray(0, used), gl.DYNAMIC_DRAW);
        for (const [made, start, strength, shadow] of calls) {
          const { width: w, height: h } = pictures[made.sheet];
          gl.bindTexture(gl.TEXTURE_2D, textures[made.sheet]);
          gl.uniform2f(place.size, w, h);
          gl.uniform1f(place.strength, strength);
          gl.uniform1f(place.shadow, shadow);
          gl.blendFunc(shadow ? gl.DST_ALPHA : gl.ONE, gl.ONE_MINUS_SRC_ALPHA);      // a shadow falls only on what is there
          gl.vertexAttribPointer(knot, 4, gl.FLOAT, false, 0, start * 4);
          gl.drawElements(gl.TRIANGLES, made.order.length, gl.UNSIGNED_SHORT, made.first * 2);
        }
        used = 0;
        calls = [];
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, wide, high);
        context.drawImage(canvas, 0, 0, wide, high, 0, 0, wide, high);
      },
    };
  }
  const spot = { x: 0, y: 0 };

  // ---------------------------------------------------------------- how he stands and moves

  const spring = (x, [speed, damping]) => ({ x, v: 0, speed, damping });
  function follow(s, to, dt) {
    s.v += ((to - s.x) * s.speed * s.speed - 2 * s.damping * s.speed * s.v) * dt;
    s.x += s.v * dt;
  }

  // Where a point of the standing body goes. His shoes stay on the floor.
  function bend(b, x, y) {
    const wide = x - MIDDLE, up = clamp((HIPS - y) / 470, 0, 1.15), leg = clamp((1590 - y) / (1590 - HIPS));
    let X = x + wide * .011 * b.breath * ease(960, 800, y) + b.twist * 17 * Math.max(0, 1 - (wide / 200) ** 2) * ease(1350, 900, y);
    let Y = y - 3.6 * b.breath * ease(980, 700, y);
    Y -= 30 * (b.shrug + (wide < 0 ? b.liftLeft : b.liftRight)) * ease(60, 175, abs(wide)) * ease(900, 680, y);
    X += wide * .07 * b.bow * up;
    Y += 78 * b.bow * up;
    const angle = b.lean * ease(1230, 840, y), dx = X - MIDDLE, dy = Y - HIPS;
    X = MIDDLE + dx * cos(angle) - dy * sin(angle) + b.sway * 15 * (y > HIPS ? ease(1640, 1120, y) : 1 - .5 * Math.min(1, up));
    Y = HIPS + dx * sin(angle) + dy * cos(angle) + b.sway * wide * .02 * (2 * Math.min(1, up) - 1) * ease(1400, 1060, y);
    X += b.crouch * 30 * sin(PI * leg) * clamp(wide / 90, -1, 1);
    Y += b.crouch * 120 * leg - b.rise * 24 * ease(1668, 1540, y);
    spot.x = MIDDLE + (X - MIDDLE) * (1 - b.stretch * .5);
    spot.y = FLOOR + (Y - FLOOR) * (1 + b.stretch) - b.hop;
  }

  // The arm as it was drawn in pose p, moved to where its joints are now. See weights().
  function reach(a, p, weight, mirrored) {
    const turn = 2 * PI, upper = a.upper.x - p.upper, away = a.fore.x - p.fore, fore = away - turn * Math.round(away / turn), hand = fore + a.hand.x - p.hand;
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
        const more = (dx * ux + dy * uy) * longer;
        dx += more * ux; dy += more * uy;
        angle = mix(a.turn, upper, weight[i * 3 + 2]); from = a.shoulder;
      }
      const c = cos(angle), s = sin(angle);
      spot.x = from[0] + dx * c - dy * s;
      spot.y = from[1] + dx * s + dy * c;
      if (mirrored) spot.x = 2 * MIDDLE - spot.x;
    };
  }

  const lids = [[45, 'eyes-lid-2'], [100, 'eyes-closed'], [135, 'eyes-lid-3'], [175, 'eyes-lid-1']];
  const shut = /closed|squeeze|wink|smile|laugh|lid|sleepy|roll|wince|down/;

  function figure() {
    const some = (from, to) => from + Math.random() * (to - from);
    const s = Object.fromEntries(Object.entries(SPRINGS).map(([name, values]) => [name, spring(0, values)]));
    const jaw = spring(0, [22, .9]), beats = { left: spring(0, [13, .42]), right: spring(0, [13, .42]) }, nodding = spring(0, [15, .5]);
    const body = { breath: 0, liftLeft: 0, liftRight: 0, hop: 0, stretch: 0, twist: 0, shrug: 0, lean: 0, sway: 0, crouch: 0, rise: 0, bow: 0 };
    const head = { x: 0, y: 0, angle: 0, yaw: 0, pitch: 0, scale: 1, jaw: 0, crown: [0, 0] };
    const face = Object.fromEntries(Object.keys(FACE_PARTS).map(name => [name, { now: '', before: '', age: 1e9, ms: 1 }]));
    const front = { now: 'head-front', before: '', age: 1e9, ms: 100 };
    const stance = { now: 'pocket', before: '', age: 1e9, ms: 90 };
    const arms = { left: arm('hang'), right: arm('pocket') };
    const loose = { pocket: ['left'], free: ['left', 'right'], folded: [] };      // the arms that are not part of the body's drawing
    let state = REST, time = some(0, 60000), shaking = 0, waving = {}, hopping = -1, hops = 0;
    let shift = 0, nextShift = 0, glance = '', nextGlance = time + 3000, gaze = '', aside = 0, above = 0, blinkAt = time + some(1500, 4000), blinks = 0;
    let speech = [], spokenFor = 0, talking = 0, flash = 0;

    function arm(name) {
      const p = poses[name];
      return {
        pose: name, drawing: p.arm, next: '', age: 0, since: 0, from: p.fore, over: 0, near: 0, aimUpper: p.upper, aimFore: p.fore, turn: 0,
        upper: spring(p.upper, [11.5, .86]), fore: spring(p.fore, [12.5, .8]), hand: spring(p.hand, [15, .62]),
        upperLong: spring(p.upperLong, [11, 1]), foreLong: { ...spring(p.foreLong, [11, 1]), now: p.foreLong },
        left: spring(p.shoulder[0], [11, 1]), top: spring(p.shoulder[1], [11, 1]),
        shoulder: [...p.shoulder], elbow: [...p.elbow], wrist: [...p.wrist], tip: [...p.tip],
      };
    }
    function put(a, name) {                       // at once, without moving there
      const p = poses[name];
      a.pose = name; a.drawing = p.arm; a.next = '';
      for (const [part, value] of [[a.upper, p.upper], [a.fore, p.fore], [a.hand, p.hand], [a.upperLong, p.upperLong], [a.foreLong, p.foreLong], [a.left, p.shoulder[0]], [a.top, p.shoulder[1]]]) { part.x = value; part.v = 0; }
      a.from = a.aimFore = p.fore; a.aimUpper = p.upper; a.over = 0;
    }
    function send(a, name) {
      if (a.pose === name) return;
      const old = poses[a.pose], p = poses[name], turn = 2 * PI;
      a.fore.x -= turn * Math.round((a.fore.x - old.fore) / turn);
      a.aimFore = a.fore.x;
      a.aimUpper = a.upper.x;
      // From one raised hand to another the way leads past his face, not down and up again.
      a.over = old.fore > 4 && p.fore < 0 ? turn : old.fore < 0 && p.fore > 4 ? -turn : 0;
      a.from = a.fore.x;
      a.near = Math.max(p.near, old.near);
      a.pose = name;
      a.since = 0;
    }
    const folded = { left: 'fold-left', right: 'fold-right' };
    const wanted = side => state.folded ? folded[side] : state[side];

    function change(layer, name, ms) {
      if (name === layer.now) return;
      if (layer.age > layer.ms * .5 || !layer.before) layer.before = layer.now;
      layer.now = name; layer.age = 0; layer.ms = ms;
    }
    // How strong the old and the new drawing are: the new one appears over the old one, and then the old one goes.
    const strengths = layer => layer.age >= layer.ms * 1.5 ? [0, 1] : [clamp(3 - 2 * layer.age / layer.ms), ease(0, layer.ms, layer.age)];

    function step(ms) {
      const dt = ms / 1000, talk = talking > 0;
      time += ms;
      // --- life at rest: breath, weight from one leg to the other, small movements of the head
      const breath = (time / 3900) % 1, wave = (period, start) => sin(time / period * 2 * PI + start);
      body.breath = breath < .42 ? ease(0, .42, breath) : 1 - ease(.42, 1, breath);
      if (time > nextShift) { shift = shift > 0 ? some(-1, -.3) : some(.3, 1); nextShift = time + some(3800, 8000); }
      const raise = side => clamp((arms[side].upper.x - 1.7) / 1.5, -.1, 1.2), lifted = raise('left') - raise('right');
      follow(s.sway, state.sway + shift * .8, dt);
      follow(s.lean, state.lean * PI / 180 + lifted * .022 - s.sway.x * .008, dt);
      follow(s.twist, state.twist - lifted * .35 + wave(9100, 1) * .12, dt);
      for (const name of ['crouch', 'rise', 'shrug', 'bow']) follow(s[name], state[name], dt);
      for (const name of ['sway', 'lean', 'twist', 'crouch', 'rise', 'shrug', 'bow']) body[name] = s[name].x;
      for (const [side, lift] of [['left', 'liftLeft'], ['right', 'liftRight']]) body[lift] = (SHOULDER - arms[side].top.x) / 30 + raise(side) * .3;
      hop(ms);
      // --- eyes, head
      if (time > nextGlance) {
        const calm = state === REST || state.calm;
        glance = glance || !calm ? '' : ['eyes-left', 'eyes-right', 'eyes-up-right', 'eyes-up-left', 'eyes-down-right'][Math.floor(some(0, 5))];
        nextGlance = time + (glance ? some(500, 1300) : some(2600, 6500));
      }
      const eyes = state.eyes || gaze || (state.head === 'head-front' ? glance : ''), [turnTo, liftTo] = TURNS[state.head];
      const side = eyes === glance && glance ? (/left/.test(eyes) ? -.14 : .14) : 0;
      if (shaking > 0) shaking -= dt;
      follow(nodding, 0, dt);
      const shake = shaking > 0 ? sin(shaking * 2 * PI * 1.9) * .4 * ease(0, .25, shaking) : 0;
      follow(s.yaw, turnTo + state.yaw + aside + side + shake * 1.6 + wave(5300, 0) * .05 + wave(2900, 2) * .025, dt);
      follow(s.pitch, liftTo + state.pitch + above + wave(4700, 4) * .05 + (talk ? wave(1300, 0) * .05 : 0), dt);
      follow(s.tilt, (state.tilt + wave(6700, 3) * .9 + wave(3100, 5) * .4 + (talk ? wave(1900, 1) * .9 : 0)) * PI / 180 - s.sway.x * .012 + s.yaw.x * .02, dt);
      const turned = s.yaw.x, lift = s.pitch.x + nodding.x;
      const direction = turned < -1.5 ? 'head-far-left' : turned < -.5 ? 'head-left' : turned > 1.5 ? 'head-far-right' : turned > .5 ? 'head-right' :
        abs(liftTo) > .5 && abs(lift) > .45 && lift * liftTo > 0 ? state.head : 'head-front';
      change(front, direction, 80);
      // --- mouth, brows, blinking
      speak(ms);
      const word = speech[0];
      follow(jaw, word ? data.speech[word[0]]?.open || 0 : /ah|aa|laugh|shock|yawn|surprise/.test(state.mouth) ? .8 : 0, dt);
      if (time > blinkAt) { blinks = time; blinkAt = time + (Math.random() < .15 ? 320 : some(2300, 5600)); }
      const closing = blinks && lids.find(([until]) => time - blinks < until);
      if (!closing) blinks = 0;
      const lid = !closing || shut.test(eyes) ? '' : !eyes || eyes === glance || eyes === gaze ? closing[1] : closing[1] === 'eyes-lid-1' ? '' : 'eyes-closed';
      change(face.eyes, lid || eyes, lid || face.eyes.now.includes('lid') || face.eyes.now === 'eyes-closed' ? 26 : FACE_PARTS.eyes);
      change(face.mouth, word ? word[0] : state.mouth, word || talk ? 62 : FACE_PARTS.mouth);
      if (flash > 0) flash -= ms;
      change(face.brows, state.brows || (flash > 0 ? 'brows-up' : ''), FACE_PARTS.brows);
      change(face.nose, state.nose, FACE_PARTS.nose);
      for (const layer of [...Object.values(face), front, stance]) layer.age += ms;
      // --- arms
      for (const name of ['left', 'right']) moveArm(name, ms, dt);
      stand();
      holdHead();
      for (const name of ['left', 'right']) joints(name);
    }

    function hop(ms) {
      if (hopping < 0) { body.hop *= .8; body.stretch *= Math.exp(-ms / 60); return; }
      hopping += ms;
      const down = 150, air = 300, land = 170, t = hopping;       // he gathers himself, leaves the floor and lands softly
      body.hop = t > down && t < down + air ? 42 * 4 * ((t - down) / air) * (1 - (t - down) / air) : 0;
      body.stretch = t < down ? -.02 * sin(PI / 2 * t / down) : t < down + air ? mix(.008, 0, (t - down) / air) : -.025 * sin(PI * clamp((t - down - air) / land));
      s.crouch.x = t < down ? Math.max(s.crouch.x, .28 * ease(0, down, t)) : t < down + air ? s.crouch.x * .8 : Math.max(s.crouch.x, .24 * sin(PI * clamp((t - down - air) / land)));
      if (t > down + air + land) hopping = --hops > 0 ? 0 : -1;
    }

    function moveArm(side, ms, dt) {
      const a = arms[side];
      send(a, wanted(side));
      const p = poses[a.pose], to = p.fore + a.over;
      a.since += ms;
      a.aimUpper += (p.upper - a.aimUpper) * (1 - Math.exp(-ms / 55));
      a.aimFore += (to - a.aimFore) * (1 - Math.exp(-ms / 80));
      const beat = beats[side], hanging = p.arm === 'hang', wave = (period, start) => sin(time / period * 2 * PI + start + (side === 'left' ? 0 : 2));
      follow(beat, 0, dt);
      let swing = 0;
      if (waving[side] > 0) {
        const left = waving[side] -= dt, whole = waving[side + 'For'];
        swing = sin((whole - left) * 2 * PI * 2.15) * ease(0, .3, whole - left) * ease(0, .35, left);
      }
      const idle = hanging ? wave(4300, 0) * .014 - body.sway * .02 + body.breath * .012 : wave(3300, 0) * .012;
      follow(a.upper, a.aimUpper + idle + a.turn * (hanging ? .25 : .8) + beat.x * .35 + swing * .05, dt);
      follow(a.fore, a.aimFore + idle * 1.8 + a.turn * (hanging ? .1 : .8) + beat.x + swing * .3, dt);
      follow(a.hand, p.hand + wave(2700, 1) * .02 - clamp(a.fore.v * .055, -.5, .5) + swing * .12, dt);      // the hand comes last
      follow(a.upperLong, p.upperLong, dt);
      follow(a.foreLong, p.foreLong, dt);
      follow(a.left, p.shoulder[0], dt);
      follow(a.top, p.shoulder[1], dt);
      const whole = to - a.from, done = abs(whole) < .3 ? a.since / 160 : clamp((a.fore.x - a.from) / whole);
      a.foreLong.now = a.foreLong.x * (1 - a.near * sin(PI * clamp(done)) * clamp((abs(whole) - .9) / 1.2));    // it comes towards us on the way
      if (a.next) {
        a.age += ms;
        if (a.age > 150) { a.drawing = a.next; a.next = ''; }
      } else if (a.drawing !== p.arm && (done > (p.late ? .72 : poses[a.drawing].late ? .12 : .4) || a.since > 420)) { a.next = p.arm; a.age = 0; }
    }

    // Which of the three bodies is there. An arm in the pocket and folded arms belong to the drawing of the body.
    function stand() {
      const want = state.folded ? 'folded' : state.right === 'pocket' ? 'pocket' : 'free', now = stance.now;
      if (want === now || stance.age < stance.ms * 1.5) return;
      const there = side => { const a = arms[side]; return !a.next && a.drawing === poses[a.pose].arm && abs(a.fore.x - poses[a.pose].fore - a.over) < .16 && abs(a.fore.v) < 2.4; };
      if (now === 'folded') for (const side of ['left', 'right']) { const to = arms[side].pose; put(arms[side], folded[side]); send(arms[side], to); }
      if (now === 'pocket') { const to = arms.right.pose; put(arms.right, 'pocket'); send(arms.right, to); }
      if (want === 'free' || now === 'folded') change(stance, 'free', 80);
      else if (now === 'pocket') change(stance, 'free', 80);
      else if (want === 'pocket' ? there('right') : there('left') && there('right')) change(stance, want, 110);
    }

    function holdHead() {
      bend(body, ...NECK);
      const lift = s.pitch.x + nodding.x, [turnBy, liftBy] = TURNS[front.now];
      // A head that is turned far sits back over the neck.
      const far = abs(s.yaw.x) * Math.min(1, abs(s.yaw.x));
      head.x = spot.x - sign(s.yaw.x) * far * 30; head.y = spot.y - clamp(lift, -1, 1) * 6 + body.bow * 6 + far * 15;
      head.angle = s.tilt.x + body.lean * .7;
      head.scale = 1 + body.bow * .035;
      head.yaw = clamp(s.yaw.x - turnBy, -.75, .75);
      head.pitch = clamp(lift - liftBy - body.bow * .35, -.8, .8);
      head.jaw = jaw.x;
      // While one head takes over from another, both have their hair in the same place.
      const { crowns } = data.head, way = clamp(s.yaw.x + 2, 0, 4), from = Math.min(3, Math.floor(way)), [ax, ay] = crowns[ROUND[from]], [bx, by] = crowns[ROUND[from + 1]];
      head.crown = [mix(ax, bx, way - from), mix(ay, by, way - from)];
      const tall = [state.head, front.now, front.before].find(name => TURNS[name]?.[1]);
      if (tall) for (const i of [0, 1]) head.crown[i] += crowns[tall][i] * clamp(lift / TURNS[tall][1]);
    }
    // Where a point of the head goes: the middle of the face moves most when he turns, the outline hardly at all.
    function turnHead(x, y, from = front.now) {
      const u = (x - FACE[0]) / 205, v = (y - FACE[1]) / 275, bulge = Math.max(0, 1 - u * u - v * v);
      const yaw = head.yaw + TURNS[front.now][0] - TURNS[from][0], pitch = head.pitch + TURNS[front.now][1] - TURNS[from][1];
      const [crownX, crownY] = data.head.crowns[from];
      const dx = x + yaw * 46 * bulge + head.crown[0] - crownX - NECK[0], dy = y - pitch * 42 * bulge + head.jaw * 9 * ease(462, 545, y) + head.crown[1] - crownY - NECK[1];
      const c = cos(head.angle) * head.scale, d = sin(head.angle) * head.scale;
      spot.x = head.x + dx * c - dy * d;
      spot.y = head.y + dx * d + dy * c;
    }

    // The joints of an arm on the page: the shoulder moves with the body, which lifts it as high as it was drawn,
    // and a hand at his head stays there.
    function joints(side) {
      const a = arms[side], p = poses[a.pose], right = side === 'right', at = x => right ? 2 * MIDDLE - x : x;
      bend(body, at(a.left.x), SHOULDER);
      a.shoulder[0] = at(spot.x); a.shoulder[1] = spot.y;
      const { x, y } = spot;
      bend(body, at(a.left.x), SHOULDER - 40);
      a.turn = atan2(spot.x - x, y - spot.y) * (right ? -1 : 1);
      const place = () => {
        a.elbow[0] = a.shoulder[0] + cos(a.upper.x) * a.upperLong.x; a.elbow[1] = a.shoulder[1] + sin(a.upper.x) * a.upperLong.x;
        a.wrist[0] = a.elbow[0] + cos(a.fore.x) * a.foreLong.now; a.wrist[1] = a.elbow[1] + sin(a.fore.x) * a.foreLong.now;
      };
      place();
      a.held = mix(a.held || 0, p.touch && a.drawing === p.arm && !a.next ? 1 : 0, .12);
      if (a.held > .01) {
        turnHead(at(p.tip[0]), p.tip[1]);
        const tipX = a.wrist[0] + cos(a.fore.x + a.hand.x) * hypot(p.tip[0] - p.wrist[0], p.tip[1] - p.wrist[1]), tipY = a.wrist[1] + sin(a.fore.x + a.hand.x) * hypot(p.tip[0] - p.wrist[0], p.tip[1] - p.wrist[1]);
        const toX = a.wrist[0] + (at(spot.x) - tipX) * a.held, toY = a.wrist[1] + (spot.y - tipY) * a.held;
        const long = hypot(toX - a.shoulder[0], toY - a.shoulder[1]), one = a.upperLong.x, two = a.foreLong.now, much = Math.max(1, long / (one + two) * 1.001);
        const inner = Math.acos(clamp((one * one * much * much + long * long - two * two * much * much) / (2 * one * much * long), -1, 1));
        const base = atan2(toY - a.shoulder[1], toX - a.shoulder[0]);
        const bent = sign((a.wrist[0] - a.shoulder[0]) * (a.elbow[1] - a.shoulder[1]) - (a.wrist[1] - a.shoulder[1]) * (a.elbow[0] - a.shoulder[0])) || 1;
        const upper = base + bent * inner, near = (angle, to) => angle - 2 * PI * Math.round((angle - to) / (2 * PI));
        const ex = a.shoulder[0] + cos(upper) * one * much, ey = a.shoulder[1] + sin(upper) * one * much;
        a.shown = { upper: near(upper, a.upper.x), fore: near(atan2(toY - ey, toX - ex), a.fore.x) };
        a.elbow[0] = ex; a.elbow[1] = ey; a.wrist[0] = toX; a.wrist[1] = toY;
      } else a.shown = null;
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
      for (const side of ['left', 'right']) if (poses[arms[side].pose].arm !== 'hang') beats[side].v -= much * some(1.6, 3);
    }

    function draw(context, view, wide, high) {
      const brush = paint();
      if (!brush) return;
      const moveBody = (x, y) => bend(body, x, y), shadow = move => (x, y, i) => { move(x, y, i); spot.x += 7; spot.y += 11; };
      const parts = side => {
        const a = arms[side], now = a.shown ? { ...a, upper: { x: a.shown.upper }, fore: { x: a.shown.fore } } : a;
        const layers = a.next ? [[a.drawing, clamp(1 - (a.age - 95) / 55)], [a.next, ease(0, 95, a.age)]] : [[a.drawing, 1]];
        return layers.flatMap(([name, strength]) => [nets[name].under, nets[name]].filter(Boolean).map(made => [made, reach(now, poses[name], made.weights, side === 'right'), strength]));
      };
      const drawArm = (side, strength) => {
        const all = parts(side);
        for (const [made, move, much] of all) brush.put(made, shadow(move), much * strength, .3);
        for (const [made, move, much] of all) brush.put(made, move, much * strength);
      };
      const behind = side => poses[arms[side].drawing].late || poses[arms[side].next]?.late || poses[arms[side].pose].late;
      const [old, fresh] = strengths(stance), mine = loose[stance.now], before = old ? loose[stance.before] || [] : [];
      if (old) {
        brush.put(nets[stance.before], moveBody, old);
        for (const side of before) if (!mine.includes(side)) drawArm(side, old);
      }
      brush.put(nets[stance.now], moveBody, fresh);
      const strength = side => before.includes(side) ? 1 : fresh;
      for (const side of mine) if (behind(side)) drawArm(side, strength(side));
      const [was, is] = strengths(front);
      const drawHead = (name, much) => {
        const move = (x, y) => turnHead(x, y, name);
        brush.put(nets[name], move, much);
        if (name === 'head-front') for (const layer of Object.values(face)) {
          const [gone, come] = strengths(layer);
          if (layer.before) brush.put(nets[layer.before], move, much * (layer.now ? gone : 1 - come));
          if (layer.now) brush.put(nets[layer.now], move, much * come);
        }
      };
      brush.put(nets[front.now], (x, y) => { turnHead(x, y); spot.y += 15; }, 1, .2);
      if (was) drawHead(front.before, was);
      drawHead(front.now, is);
      for (const side of mine) if (!behind(side)) drawArm(side, strength(side));
      brush.show(context, view, wide, high);
    }

    return {
      step, draw,
      get resting() { return state === REST; },
      aim(next) { state = next; },
      // Straight to the pose, for visitors who switched motion off.
      jump() {
        for (const name of Object.keys(s)) { s[name].v = 0; s[name].x = state[name] * (name === 'tilt' || name === 'lean' ? PI / 180 : 1); }
        s.yaw.x += TURNS[state.head][0]; s.pitch.x += TURNS[state.head][1];
        for (const side of ['left', 'right']) put(arms[side], wanted(side));
        stance.now = state.folded ? 'folded' : state.right === 'pocket' ? 'pocket' : 'free';
        front.now = state.head;
        for (const name of ['sway', 'lean', 'twist', 'crouch', 'rise', 'shrug', 'bow']) body[name] = s[name].x;
        for (const [name, layer] of Object.entries(face)) layer.now = state[name];
        for (const layer of [...Object.values(face), front, stance]) { layer.before = ''; layer.age = 1e9; }
        holdHead();
        for (const side of ['left', 'right']) joints(side);
      },
      move(what, much) {
        if (what === 'nod') nodding.v -= much * 3.4;
        else if (what === 'shake') shaking = much / 1.9;
        else if (what === 'hop') { hops = much; if (hopping < 0) hopping = 0; }
        else if (what === 'wave') for (const side of much === 'both' ? ['left', 'right'] : [much]) waving[side] = waving[side + 'For'] = 1.45;
        else if (what === 'beat') for (const side of much === 'both' ? ['left', 'right'] : [much]) beats[side].v -= 3.4;
      },
      look(name, x, y) { gaze = name; aside = x; above = y; },
      say(more) { speech.push(...more); speech = speech.slice(-70); if (speech[0]?.[2]) stress(speech[0][2]); },
      hush() { speech = []; spokenFor = 0; },
      hands: () => ['left', 'right'].filter(side => loose[stance.now].includes(side)).map(side => {
        const a = arms[side], long = 85, x = a.wrist[0] + cos(a.fore.x + a.hand.x) * long, y = a.wrist[1] + sin(a.fore.x + a.hand.x) * long;
        return [side === 'right' ? 2 * MIDDLE - x : x, y];
      }),
    };
  }

  // ---------------------------------------------------------------- reactions

  // The pose after a step of a reaction, and the short movements that begin with it.
  function read(state, words) {
    const next = { ...state }, moves = [];
    for (const word of words.split(' ')) {
      const [name, value] = word.split(':');
      if (word === 'face') next.eyes = next.brows = next.nose = next.mouth = '';
      else if (word === 'stand') Object.assign(next, STAND);
      else if (name === 'arms') Object.assign(next, { folded: value === 'folded', left: REST.left, right: REST.right });
      else if (name === 'left' || name === 'right') Object.assign(next, { [name]: value, folded: false });
      else if (name in STAND) next[name] = Number(value);
      else if (value) moves.push([name, /\d/.test(value) ? Number(value) : value]);
      else if (word) next[word.split('-')[0]] = word;
    }
    return [next, moves];
  }

  // The letters as movements of the mouth: which one, how long, and how much the head and the hands go with it.
  function mouths(text) {
    const list = [];
    let rest = text.toLowerCase(), stressed = 1;
    while (rest) {
      const hit = letters.find(([l]) => rest.startsWith(l)), last = list.at(-1);
      if (!hit) stressed = stressed || (/^\s[^\s]{6}/.test(rest) && Math.random() < .5 ? .55 : 0);
      else if (last?.[0] === hit[1]) last[1] += hit[2] / 2;
      else { list.push([hit[1], hit[2], stressed]); stressed = hit[1] === 'mouth-rest' ? 1 : 0; }
      rest = rest.slice(hit ? hit[0].length : 1);
    }
    return list;
  }

  function mount(host, { view = 'figure' } = {}) {
    const canvas = document.createElement('canvas'), context = canvas.getContext('2d');
    const box = VIEWS[view];
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = `display:block;width:100%;height:auto;aspect-ratio:${box[2]}/${box[3]};pointer-events:none`;
    host.append(canvas);
    const amr = figure();
    let playing = '', run = 0, disposed = false, frame = 0, last = 0, cost = 0, slow = 0, sharp = 3, stepTimer, finishPlay;

    function tick(now) {
      frame = 0;
      if (disposed || !data) return;
      const gap = now - last, wide = Math.round(canvas.clientWidth * Math.min(sharp, devicePixelRatio || 1));
      if (!wide) return;
      if (!quiet()) {
        refresh();
        // A calm breath needs fewer pictures than a gesture. A slow device gets time for the rest of the page, and fewer pixels.
        if (gap < Math.max(playing ? 14 : 30, cost * 2)) return;
        for (let left = Math.min(gap, 90); left > 0; left -= 8) amr.step(Math.min(8, left));
      }
      last = now;
      const high = Math.round(wide * box[3] / box[2]);
      if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; }
      const start = performance.now();
      amr.draw(context, box, wide, high);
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
      finishPlay?.(false);
      finishPlay = undefined;
    }
    function rest() {
      if (quiet()) { playing = ''; aim(REST); } else play('rest');
    }
    function play(name, rounds = Infinity) {
      const id = ++run, reaction = data?.reactions[name];
      cancelPlay();
      if (disposed) return Promise.resolve(false);
      if (!reaction) { rest(); return Promise.resolve(false); }
      playing = name === 'rest' ? '' : name;
      const { steps, end, loop, still, mixed } = reaction;
      let now = { ...REST, calm: !playing };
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
          aim(state);
          for (const [what, much] of moves) amr.move(what, much);
          stepTimer = setTimeout(() => {
            if (mixed && loop !== null) {                  // the steps of talking and of standing around come in any order
              let next = loop + Math.floor(Math.random() * (steps.length - loop));
              if (next === i) next = next + 1 < steps.length ? next + 1 : loop;
              show(next);
            } else if (!final) show(i + 1);
            else if (loop !== null && --rounds > 0) show(loop);
            else finish();
          }, (final ? end : steps[i + 1][0]) - steps[i][0]);
        };
        show(0);
      });
    }

    const say = text => { if (!quiet() && data) amr.say(mouths(text)); };
    function onStage(x, y) {
      const r = canvas.getBoundingClientRect(), scale = r.width / box[2];
      return [(x - r.left) / scale + box[0], (y - r.top) / scale + box[1], scale];
    }
    function partAt(x, y) {
      if (!canvas.clientWidth) return '';
      const [sx, sy] = onStage(x, y), aside = abs(sx - 94);
      if (sy < 4 || sy > 256) return '';
      if (amr.hands().some(([hx, hy]) => hypot(drawnX(sx) - hx, drawnY(sy) - hy) < 80)) return 'hand';
      if (sy < 26) return aside < 30 ? 'hair' : '';
      if (sy < 85) return aside < 34 ? 'face' : '';
      if (sy > 226) return aside < 42 ? 'shoes' : '';
      return sy < 158 && aside < 44 ? 'jacket' : '';
    }
    function look(x, y) {
      if (playing || quiet()) return;
      const [sx, sy, scale] = onStage(x, y), dx = (sx - 94) * scale, dy = (sy - 46) * scale, near = 26;
      const across = abs(dx) > near ? (dx < 0 ? 'left' : 'right') : '', down = abs(dy) > near ? (dy < 0 ? 'up' : 'down') : '';
      amr.look(across || down ? 'eyes-' + [down, across].filter(Boolean).join('-') : '', clamp(dx / 1100, -.3, .3), clamp(-dy / 1300, -.25, .2));
    }
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refresh);
    watch?.observe(canvas);
    function motionChanged() {
      ++run;
      cancelPlay();
      amr.hush();
      amr.look('', 0, 0);
      rest();
    }
    reduced.addEventListener?.('change', motionChanged);
    motionChanged();
    return {
      play, say, look, partAt,
      rest: () => { ++run; cancelPlay(); rest(); },
      hush: () => amr.hush(),
      destroy: () => { disposed = true; reduced.removeEventListener?.('change', motionChanged); ++run; cancelPlay(); cancelAnimationFrame(frame); watch?.disconnect(); canvas.remove(); },
    };
  }

  window.AmrParts = Object.freeze({ load, has, reactionFor, mount, figure, read, VIEWS, REST });
})();
