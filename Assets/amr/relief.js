/* Gives the drawn Amr a body. The motion engine keeps painting every pose on its own flat
   canvas. This turns each painted frame into a rounded figure, lit and standing on a small
   round base, and turns it towards the visitor. Plain WebGL, so no page needs a 3D library. */
const W = 192, H = 256, NX = 48, NY = 64, STEP = 4;
const WIDE = 264, TALL = 316, FLOOR = 247, LOW = -38, FAR = 1000; // The view, in stage pixels.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const COLOURS = {
  light: { top: '#fdf8ec', rim: '#dfa93f', side: '#12464e', shade: .3 },
  dark: { top: '#e8e0cd', rim: '#e2b550', side: '#1f646b', shade: .46 },
};
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

const LIGHT = `
  const vec3 L = vec3(-.44, .56, .70);
  float lit(vec3 n) { return .5 + .72 * max(dot(n, L), 0.) + .10 * n.y; }`;
const BODY = [`
  attribute vec2 at; attribute float high; attribute vec3 slope;
  uniform mat4 view; uniform mat3 turn; uniform mediump float side;
  varying vec2 uv; varying vec3 n;
  void main() {
    uv = at / vec2(${W}., ${H}.);
    n = turn * vec3(slope.xy, slope.z * sign(side));
    gl_Position = view * vec4(at.x - ${W / 2}., ${FLOOR}. - at.y, high * side, 1.);
  }`, `
  precision mediump float;
  uniform sampler2D art; uniform float side; varying vec2 uv; varying vec3 n; ${LIGHT}
  float tone(vec2 p) { vec4 c = texture2D(art, p); return dot(c.rgb, vec3(.3, .6, .1)) + (1. - c.a) * .4; }
  void main() {
    vec4 c = texture2D(art, uv);
    if (c.a < .03) discard;
    // His back has no drawing of its own, so it takes the soft colours of his front.
    if (side < 0.) {
      vec4 sum = vec4(0.);
      for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) sum += texture2D(art, uv + vec2(float(i) * 8. / ${W}., float(j) * 7. / ${H}.));
      c = vec4(sum.rgb / max(sum.a, .01) * .62, 1.) * c.a;
    }
    vec2 e = vec2(1.4 / ${W}., 1.4 / ${H}.);
    // Folds, hair and features in the drawing catch the light too.
    vec2 fold = vec2(tone(uv - vec2(e.x, 0.)) - tone(uv + vec2(e.x, 0.)), tone(uv + vec2(0., e.y)) - tone(uv - vec2(0., e.y)));
    vec3 m = normalize(normalize(n) - vec3(fold * (side < 0. ? 0. : .3), 0.));
    float shade = lit(m) / lit(vec3(0., 0., 1.));
    float shine = pow(max(dot(m, normalize(L + vec3(0., 0., 1.))), 0.), 24.) * .13;
    float edge = pow(1. - clamp(m.z, 0., 1.), 3.) * .16;
    gl_FragColor = vec4(c.rgb * mix(vec3(.80, .86, .92), vec3(1.1, 1.085, 1.05), clamp(shade, 0., 1.)) * clamp(shade, .5, 1.2) + (shine + edge) * c.a * vec3(1., .97, .9), c.a);
  }`];
const BASE = [`
  attribute vec3 at; attribute vec3 slope; attribute vec3 tint;
  uniform mat4 view; uniform mat3 turn; varying vec3 n, colour, place;
  void main() { n = turn * slope; colour = tint; place = at; gl_Position = view * vec4(at, 1.); }`, `
  precision mediump float;
  uniform float dark; varying vec3 n, colour, place; ${LIGHT}
  void main() {
    vec3 m = normalize(n);
    float shade = lit(m) / lit(vec3(0., 1., 0.));
    // His shadow falls to the right, away from the light.
    float cover = m.y > .9 ? smoothstep(1.3, .2, length((place.xz - vec2(5., 0.)) / vec2(44., 20.))) : 0.;
    float shine = pow(max(dot(m, normalize(L + vec3(0., 0., 1.))), 0.), 30.) * .22;
    gl_FragColor = vec4(colour * clamp(shade, .45, 1.15) * (1. - dark * cover) + shine, 1.);
  }`];

export function relief(sprite, { inline = false, still = () => false } = {}) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) return null;
  canvas.className = 'amr-relief';
  // It stands exactly over the flat drawing, with room around it for the base and for turning.
  canvas.style.cssText = `position:absolute;pointer-events:none;width:${WIDE / W * 100}%;height:${TALL / H * 100}%;left:${(W - WIDE) / 2 / W * 100}%;bottom:${(LOW + H - FLOOR) / H * 100}%;max-width:none`;

  const program = ([vertex, fragment]) => {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const names = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const { name } = gl.getActiveUniform(p, i); names[name] = gl.getUniformLocation(p, name); }
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i--;) { const { name } = gl.getActiveAttrib(p, i); names[name] = gl.getAttribLocation(p, name); }
    return { p, names };
  };
  const body = program(BODY), base = program(BASE);
  if (!body || !base) return null;
  const store = (data, use, type = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, use); return b; };
  const point = (where, size, buffer, stride = 0, offset = 0) => { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.enableVertexAttribArray(where); gl.vertexAttribPointer(where, size, gl.FLOAT, false, stride, offset); };

  // The figure is a sheet of points that swells inside his outline.
  const flat = new Float32Array(NX * NY * 2), faces = [];
  for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
    const i = y * NX + x;
    flat[i * 2] = (x + .5) * STEP; flat[i * 2 + 1] = (y + .5) * STEP;
    if (x < NX - 1 && y < NY - 1) faces.push(i, i + NX, i + 1, i + 1, i + NX, i + NX + 1);
  }
  const sheet = store(flat, gl.STATIC_DRAW), mesh = store(new Uint16Array(faces), gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER);
  const swell = new Float32Array(NX * NY), form = new Float32Array(NX * NY * 4), shape = store(form, gl.DYNAMIC_DRAW);
  const small = document.createElement('canvas');
  small.width = NX; small.height = NY;
  const pen = small.getContext('2d', { willReadFrequently: true });
  const art = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, art);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  // The round base: a cream top, a gold rim and a green side.
  let stand, standCount = 0;
  function buildBase() {
    const c = COLOURS[document.documentElement.dataset.amrTheme === 'dark' ? 'dark' : 'light'];
    const rings = [[0, 0, 0, 1, 'top'], [54, 0, 0, 1, 'top'], [56, -.6, .4, .9, 'top'], [57.5, -2.4, .9, .4, 'top'],
      [57.5, -2.4, .7, .7, 'rim'], [59.5, -4, 1, .2, 'rim'], [59.5, -6, 1, -.2, 'rim'], [58, -6.6, 1, 0, 'side'], [60, -17, 1, 0, 'side'], [58.5, -19, .7, -.7, 'side']];
    const data = [], corner = (r, a) => {
      const [radius, y, out, up, name] = r, l = Math.hypot(out, up) || 1;
      data.push(Math.cos(a) * radius, y, Math.sin(a) * radius, Math.cos(a) * out / l, up / l, Math.sin(a) * out / l, ...rgb(c[name]));
    };
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < 64; k++) {
      const a = k / 64 * Math.PI * 2, b = (k + 1) / 64 * Math.PI * 2;
      for (const [r, t] of [[i - 1, a], [i, a], [i, b], [i - 1, a], [i, b], [i - 1, b]]) corner(rings[r], t);
    }
    if (stand) gl.deleteBuffer(stand);
    stand = store(new Float32Array(data), gl.STATIC_DRAW);
    standCount = data.length / 9;
    shade = c.shade;
  }
  let shade = .3;
  buildBase();

  // Rounds the outline like a pillow: wide parts stand out further than narrow ones.
  let formed = false;
  const under = { at: 0, to: 0 }; // The middle of the base.
  function round(source) {
    pen.clearRect(0, 0, NX, NY);
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(source, 0, 0, NX, NY);
    const { data } = pen.getImageData(0, 0, NX, NY);
    const inside = i => data[i * 4 + 3] > 90;
    for (let n = formed ? 16 : 90; n--;) for (let y = 1; y < NY - 1; y++) for (let x = 1; x < NX - 1; x++) {
      const i = y * NX + x;
      swell[i] = inside(i) ? swell[i] + 1.7 * ((swell[i - 1] + swell[i + 1] + swell[i - NX] + swell[i + NX] + 2 * STEP * STEP) / 4 - swell[i]) : 0;
    }
    formed = true;
    // Where his shoes are. Some drawings, such as the scarf in the wind, stand well to one side.
    let sum = 0, count = 0;
    for (let y = Math.floor((FLOOR - 12) / STEP); y < FLOOR / STEP; y++) for (let x = 0; x < NX; x++) if (inside(y * NX + x)) { sum += (x + .5) * STEP - W / 2; count++; }
    if (count > 6) under.to = Math.abs(sum / count) > 12 ? clamp(sum / count, -40, 40) : 0;
    for (let i = 0; i < swell.length; i++) form[i * 4] = (Math.sqrt(Math.max(0, swell[i]) + 9) - 3) * .92;
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
      const i = y * NX + x, z = (a, b) => form[(clamp(y + b, 0, NY - 1) * NX + clamp(x + a, 0, NX - 1)) * 4];
      const dx = (z(-1, 0) - z(1, 0)) / (2 * STEP), dy = (z(0, 1) - z(0, -1)) / (2 * STEP), l = Math.hypot(dx, dy, 1);
      form[i * 4 + 1] = dx / l; form[i * 4 + 2] = dy / l; form[i * 4 + 3] = 1 / l;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, shape); gl.bufferSubData(gl.ARRAY_BUFFER, 0, form);
    gl.bindTexture(gl.TEXTURE_2D, art);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  }

  // Springs carry every turn, so he overshoots a little and settles.
  const REST = inline ? .3 : -.3;
  const yaw = { at: REST, speed: 0, to: REST }, pitch = { at: 0, speed: 0, to: 0 }, hop = { at: 0, speed: 0, to: 0 };
  let busy = false, frame = 0, last = 0, painted = null, wanderer = 0, over = false, gone = false, late = 0, touched = 0, shown = '', drawnAt = 0;
  const spring = (s, pull, drag, dt) => { s.speed += ((s.to - s.at) * pull - s.speed * drag) * dt; s.at += s.speed * dt; return Math.abs(s.to - s.at) > .002 || Math.abs(s.speed) > .01; };

  function draw(now) {
    frame = 0;
    if (gone || !sprite.isConnected) return;
    // A slow device keeps the figure, without the springs.
    if (busy && now - last > 70) late += (now - last) / 70;
    const dt = Math.min(.034, (now - last) / 1000 || .016);
    last = now;
    const quiet = still(), posing = !/^(rest|gaze|blink|wink)$/.test(sprite.dataset.pose || 'rest');
    let moving = false;
    if (quiet) { yaw.at = REST; pitch.at = hop.at = 0; }
    else if (late > 14) { yaw.at = posing ? clamp(yaw.to, -.24, .24) : yaw.to; pitch.at = pitch.to; hop.at = 0; }
    else {
      const wanted = yaw.to;
      // Props are drawn flat beside him, so he turns less while he holds one.
      if (posing) yaw.to = clamp(wanted, -.24, .24);
      for (let i = 0; i < 2; i++) moving = [spring(yaw, 62, 9, dt / 2), spring(pitch, 70, 10, dt / 2), spring(hop, 240, 13, dt / 2)].some(Boolean);
      yaw.to = wanted;
      if (posing && Math.abs(yaw.speed) < .01) moving = Math.abs(hop.speed) > .01;
    }
    const ratio = Math.min(devicePixelRatio || 1, 3), wide = Math.round(canvas.clientWidth * ratio), tall = Math.round(canvas.clientHeight * ratio);
    if (!wide || !tall) return;
    if (canvas.width !== wide || canvas.height !== tall) { canvas.width = wide; canvas.height = tall; }
    gl.viewport(0, 0, wide, tall);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const [c, s, d, e] = [Math.cos(yaw.at), Math.sin(yaw.at), Math.cos(.15 + pitch.at), Math.sin(.15 + pitch.at)];
    // Columns of the turn, then the view that keeps the drawing at its own size.
    const turn = [c, s * e, -s * d, 0, d, e, s, -c * e, c * d];
    under.at = quiet || late > 14 || Math.abs(under.to - under.at) < .3 ? under.to : under.at + (under.to - under.at) * .25;
    if (under.at !== under.to) moving = true;
    const view = (lift, across = 0) => {
      const middle = LOW + TALL / 2, m = new Float32Array(16);
      for (let k = 0; k < 3; k++) {
        m[k * 4] = turn[k * 3] * 2 / WIDE * FAR; m[k * 4 + 1] = turn[k * 3 + 1] * 2 / TALL * FAR;
        m[k * 4 + 2] = -turn[k * 3 + 2] * 2; m[k * 4 + 3] = -turn[k * 3 + 2];
      }
      m[12] = turn[0] * across * 2 / WIDE * FAR;
      m[13] = (turn[1] * across + turn[4] * lift - middle) * 2 / TALL * FAR;
      m[15] = FAR - turn[2] * across - turn[5] * lift; m[14] = (m[15] - FAR) * 2;
      return m;
    };
    gl.useProgram(base.p);
    gl.uniformMatrix4fv(base.names.view, false, view(0, under.at)); gl.uniformMatrix3fv(base.names.turn, false, turn);
    gl.uniform1f(base.names.dark, shade * (1 - clamp(hop.at / 40, 0, .7)));
    point(base.names.at, 3, stand, 36); point(base.names.slope, 3, stand, 36, 12); point(base.names.tint, 3, stand, 36, 24);
    gl.drawArrays(gl.TRIANGLES, 0, standCount);
    gl.useProgram(body.p);
    gl.bindTexture(gl.TEXTURE_2D, art);
    gl.uniformMatrix4fv(body.names.view, false, view(Math.max(-3, hop.at))); gl.uniformMatrix3fv(body.names.turn, false, turn);
    for (const name of ['at', 'slope', 'tint']) if (base.names[name] !== undefined) gl.disableVertexAttribArray(base.names[name]);
    point(body.names.at, 2, sheet); point(body.names.high, 1, shape, 16); point(body.names.slope, 3, shape, 16, 4);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh);
    for (const side of [-.4, 1]) { gl.uniform1f(body.names.side, side); gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0); }
    busy = moving;
    if (moving) wake();
  }
  function wake() { if (!gone && !document.hidden) frame ||= requestAnimationFrame(draw); }

  // The motion engine calls this after each frame it paints.
  sprite.amrPainted = source => {
    source.style.opacity = '0';
    // While he only breathes and nobody moves, a few frames a second are enough.
    const now = performance.now(), key = sprite.dataset.frame + sprite.dataset.pose, gap = late > 14 ? 420 : now - touched > 2500 ? 170 : 0;
    if (canvas.isConnected && source === painted && key === shown && now - drawnAt < gap && /^(rest|gaze)$/.test(sprite.dataset.pose)) return;
    shown = key; drawnAt = now;
    painted = source;
    try { round(source); } catch { return destroy(); }
    if (!canvas.isConnected) sprite.append(canvas);
    wake();
  };

  const off = new AbortController(), on = (target, name, fn) => target.addEventListener(name, fn, { passive: true, signal: off.signal });
  function face(event) {
    if (still()) return;
    const box = sprite.getBoundingClientRect();
    if (!box.width) return;
    touched = performance.now();
    yaw.to = clamp(Math.atan2(event.clientX - box.left - box.width / 2, 420) * .68, -.5, .5);
    pitch.to = clamp((event.clientY - box.top - box.height * .3) / 2600, -.12, .16);
    clearTimeout(wanderer);
    wanderer = setTimeout(wander, 3600);
    wake();
  }
  // Left alone, he looks around now and then.
  function wander() {
    if (gone) return;
    clearTimeout(wanderer);
    if (!still() && !document.hidden) {
      yaw.to = Math.abs(yaw.to - REST) > .1 ? REST : REST + (Math.random() - .5) * .8;
      pitch.to = 0;
      wake();
    }
    wanderer = setTimeout(wander, 4200 + Math.random() * 3800);
  }
  on(document, 'pointermove', face);
  on(document, 'pointerdown', face);
  let scrolled = scrollY;
  if (!inline) on(window, 'scroll', () => {
    if (!still()) { pitch.speed = clamp(pitch.speed + (scrollY - scrolled) * .0022, -.9, .9); wake(); }
    scrolled = scrollY;
  });
  const holder = sprite.closest('button');
  if (holder) {
    on(holder, 'pointerenter', () => { if (!over && !still()) { over = true; hop.speed = 90; wake(); } });
    on(holder, 'pointerleave', () => { over = false; });
  }
  on(document, 'visibilitychange', wake);
  const themes = new MutationObserver(() => { buildBase(); wake(); });
  themes.observe(document.documentElement, { attributeFilter: ['data-amr-theme'] });
  on(canvas, 'webglcontextlost', () => destroy());
  wanderer = setTimeout(wander, 3000);
  if (inline) { hop.speed = 70; yaw.at = -.5; }

  // Hands the flat drawing back.
  function destroy() {
    if (gone) return;
    gone = true;
    sprite.style.filter = '';
    off.abort(); themes.disconnect();
    clearTimeout(wanderer);
    cancelAnimationFrame(frame);
    delete sprite.amrPainted;
    if (painted) painted.style.opacity = '';
    canvas.remove();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return { destroy, canvas };
}
