// Two voices as one weave of sound: a banker's from the left microphone and an engineer's
// from the right. Loaded by voices.js.
import {
  AmbientLight, Color, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry,
  Quaternion, Scene, ShadowMaterial, TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from './vendor/three-0.188.0/three.min.js';
import { drawn, roundedBox, studio } from './studio-3d.js';

const PITCH = 8.4, MOST = 100, RADIUS = 27, MIDDLE = 92, DEEP = 128;
// Who speaks when, in seconds: one asks, the other answers, then both talk.
const TALK = [[0, 2.4, [1, 0]], [2.4, 4.8, [0, 1]], [4.8, 7.4, [1, 1]]];

const THEMES = {
  light: { voices: [['#0d4a4c', '#3aa391'], ['#c98a1c', '#f0d08a']], top: '#fdf8ec', gold: '#e0ac45', deep: '#12464e', green: '#1c786c',
           shadow: '#17383e', ground: .2, key: 2.6, fill: .85, env: .6, exposure: 1.02 },
  dark:  { voices: [['#1f7f77', '#7fd3c2'], ['#cf952c', '#f2d698']], top: '#e9e2d0', gold: '#e2b550', deep: '#1c5a63', green: '#2c8577',
           shadow: '#000a0d', ground: .5, key: 2.1, fill: .5, env: .48, exposure: .98 },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = t => t * t * (3 - 2 * t);
// The outline of speech: syllables inside phrases. s is a distance along the sound.
const speech = (s, voice) => {
  const syllable = Math.abs(Math.sin(s * .052 + voice) * .7 + Math.sin(s * .119 + voice * 2.1) * .3), phrase = .5 + .5 * Math.sin(s * .0137 + voice * 1.7);
  return syllable * (.35 + .65 * phrase);
};

export function createVoices(canvas, { theme = 'light', names }) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), environment = scene.environment = studio(renderer);
  const camera = new PerspectiveCamera(17, 1, 100, 9000);
  const ambient = new AmbientLight('#fff8ea'), key = new DirectionalLight('#fff3dc');
  key.position.set(-190, 520, 330);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 1024);
  key.shadow.radius = 4; key.shadow.bias = -.0005; key.shadow.normalBias = .6;
  const floor = new Mesh(new PlaneGeometry(5000, 2000), new ShadowMaterial());
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -18;
  floor.receiveShadow = true;
  scene.add(ambient, key, key.target, floor);

  const satin = (roughness, clearcoat = .3) => new MeshPhysicalMaterial({ roughness, clearcoat, clearcoatRoughness: .4 });
  const paint = { top: satin(.6, .1), gold: new MeshStandardMaterial({ metalness: .6, roughness: .32 }), deep: satin(.4), green: satin(.4) };
  const mesh = (geometry, material, x = 0, y = 0, z = 0) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
  const group = (...parts) => { const g = new Group(); g.add(...parts); return g; };

  // A long low table under the sound. Its length follows the shape of the view.
  let table = null;
  function setTable(half) {
    table?.traverse(o => o.geometry?.dispose());
    table?.removeFromParent();
    const slab = (grow, h, y, material) => {
      const m = mesh(new ExtrudeGeometry(roundedBox(half * 2 + grow, DEEP + grow, DEEP / 2 + grow / 2 - .5), { depth: h, bevelSize: 1.4, bevelThickness: 1.4, bevelSegments: 3, curveSegments: 24 }), material, 0, y);
      m.rotation.x = -Math.PI / 2;
      return m;
    };
    table = group(slab(-6, 10, -16, paint.deep), slab(1, 1.4, -5.4, paint.gold), slab(0, 3, -3, paint.top));
    scene.add(table);
  }

  // A studio microphone on a round foot, with the name of its speaker.
  const labels = [];
  function microphone(name, colour) {
    const points = [[0, 0], [15, 0], [16.5, 2], [16.5, 34], [19, 37], [19, 40]].map(p => new Vector2(...p));
    const body = mesh(new LatheGeometry(points, 40), colour, 0, 62);
    const head = [new Vector2(19, 0)];
    for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; head.push(new Vector2(Math.cos(a) * 22, 22 + Math.sin(a) * 24)); }
    const grille = mesh(new LatheGeometry(head, 40), paint.top, 0, 102);
    const rings = [0, 1, 2, 3, 4, 5, 6].map(i => {
      const y = 4 + i * 6, r = y < 22 ? 19 + 3 * y / 22 : 22 * Math.sqrt(Math.max(0, 1 - ((y - 22) / 24) ** 2));
      const m = mesh(new TorusGeometry(r + .3, 1, 8, 40), paint.gold, 0, 102 + y);
      m.rotation.x = Math.PI / 2;
      return m;
    });
    const band = mesh(new TorusGeometry(19.4, 2, 10, 40), paint.gold, 0, 102); band.rotation.x = Math.PI / 2;
    const stem = mesh(new CylinderGeometry(3, 3, 58, 20), paint.gold, 0, 33), foot = mesh(new CylinderGeometry(29, 31, 6, 48), paint.deep, 0, 4);
    const tag = mesh(new ExtrudeGeometry(roundedBox(82, 25, 7), { depth: 3, bevelSize: .8, bevelThickness: .8, bevelSegments: 2 }), colour, 0, 15, 36);
    tag.rotation.x = -.35;
    const label = new Mesh(new PlaneGeometry(78, 19.5), new MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false, map: drawn(512, 128, (c, w, h) => {
      c.fillStyle = colour === paint.gold ? '#123c42' : '#fffaf0'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 88px Inter, system-ui, sans-serif';
      c.fillText(name, w / 2, h / 2 + 4);
    }) }));
    label.position.z = 4.2;
    tag.add(label);
    labels.push(label);
    const upper = group(body, grille, band, ...rings), whole = group(upper, stem, foot, tag);
    whole.userData.upper = upper;
    scene.add(whole);
    return whole;
  }
  const mics = [microphone(names[0], paint.green), microphone(names[1], paint.gold)];

  const slat = new ExtrudeGeometry(roundedBox(4.2, 58, 2), { depth: 8, bevelSize: .8, bevelThickness: .8, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -4);
  const waves = [0, 1].map(() => {
    const m = new InstancedMesh(slat, satin(.42, .35), MOST);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    scene.add(m);
    return m;
  });

  const state = { x: 0, y: 0 };
  const voices = [0, 1].map(i => ({ along: i * 90 + 40, pace: 0, level: 0, want: 0 }));
  let reach = 300, count = 72, aspect = 3, last = 0, born = 0, turn = .5, script = null, started = 0, touch = 0, touchAt = 0, wantTouch = 0;

  function setTheme(name) {
    const t = THEMES[name] || THEMES.light;
    for (const k of ['top', 'gold', 'deep', 'green']) paint[k].color.set(t[k]);
    paintWaves(t);
    floor.material.color.set(t.shadow); floor.material.opacity = t.ground;
    key.intensity = t.key; ambient.intensity = t.fill;
    scene.environmentIntensity = t.env; renderer.toneMappingExposure = t.exposure;
  }
  let palette = THEMES.light;
  const mixed = new Color(), far = new Color();
  function paintWaves(t = palette) {
    palette = t;
    waves.forEach((wave, v) => {
      for (let i = 0; i < count; i++) {
        const u = i / Math.max(1, count - 1), away = v ? 1 - u : u;
        wave.setColorAt(i, mixed.set(t.voices[v][0]).lerp(far.set(t.voices[v][1]), smooth(away)));
      }
      wave.instanceColor.needsUpdate = true;
    });
  }
  function resize(width, height, ratio) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    aspect = width / height;
    reach = clamp(aspect * 108 - 22, 140, 366);
    count = Math.min(MOST, Math.floor(reach * 2 / PITCH));
    waves.forEach(wave => { wave.count = count; });
    setTable(reach + 82);
    mics.forEach((mic, i) => { mic.position.x = (i ? 1 : -1) * (reach + 38); mic.userData.upper.rotation.z = (i ? 1 : -1) * .09; });
    paintWaves();
    camera.aspect = aspect;
  }

  // Starts the conversation, from the start or with one of the two.
  function talk(now, first = 0) {
    started = now;
    script = TALK.map(([from, to, who]) => [from, to, first ? [who[1], who[0]] : who]);
  }
  function enter(now, animate) {
    born = animate ? now : now - 1e6;
    if (animate) talk(now + 700);
  }
  const point = new Vector3();
  // Which microphone is under a point, 0 or 1, or -1. at is that point along the sound.
  function hit(px, py) {
    for (const i of [0, 1]) {
      point.set(mics[i].position.x, 74, 0).project(camera);
      if (Math.abs(point.x / 2 + .5 - px) < 48 / (reach * 2 + 260) && py > .05) return i;
    }
    return -1;
  }
  function feel(px) { wantTouch = px === null ? 0 : 1; if (px !== null) touchAt = (px - .5) * (reach * 2 + 250); }

  const matrix = new Matrix4(), at = new Vector3(), size = new Vector3(), spin = new Quaternion(), axis = new Vector3(1, 0, 0);
  function render(now, animate = true) {
    const dt = animate ? clamp(now - last, 0, 100) / 1000 : 10;
    last = now;
    let busy = false;
    const time = (now - started) / 1000, part = script && animate ? script.find(([from, to]) => time < to) : null;
    if (!part) script = null; else busy = true;
    voices.forEach((voice, v) => {
      voice.want = part && time > 0 ? part[2][v] : 0;
      voice.pace += (voice.want - voice.pace) * (1 - Math.exp(-dt * 4));
      // A listener's sound goes quiet, and both rest at the same calm height.
      const level = part && time > 0 ? (voice.want ? 1.15 : .4) : .82;
      voice.level += (level - voice.level) * (1 - Math.exp(-dt * 4));
      if (voice.pace > .004 || Math.abs(level - voice.level) > .004) busy = true; else { voice.pace = 0; voice.level = level; }
      if (animate) voice.along -= voice.pace * dt * 190;
    });
    if (animate) turn += (voices[0].pace + voices[1].pace) * dt * .5;
    touch += (wantTouch - touch) * (1 - Math.exp(-dt * 7));
    if (Math.abs(wantTouch - touch) > .004) busy = true; else touch = wantTouch;

    const age = (now - born) / 1000;
    if (age < 1.9) busy = true;
    waves.forEach((wave, v) => {
      const voice = voices[v];
      for (let i = 0; i < count; i++) {
        const x = (i - (count - 1) / 2) * PITCH, away = (v ? reach - x : x + reach), share = away / (reach * 2);
        // It grows out of its own microphone, then both wind around each other.
        const grown = animate ? smooth(clamp((age - .3 - share * .9) / .6, 0, 1)) : 1;
        const near = Math.min(1, away / 90), ends = Math.min(1, (reach * 2 - away) / 70);
        const angle = x * .0155 + turn + v * Math.PI;
        const tall = (.3 + 1.75 * speech(voice.along + away, v * 1.3) * voice.level * (1 - share * .3)) * (1 + touch * .7 * Math.exp(-(((x - touchAt) / 46) ** 2)));
        const r = RADIUS * near * (.5 + .5 * ends);
        at.set(x, MIDDLE + Math.sin(angle) * r * .9 + (1 - near) * 14, Math.cos(angle) * r);
        size.set(1, Math.max(.001, tall * grown * (.35 + .65 * ends)), Math.max(.001, grown));
        wave.setMatrixAt(i, matrix.compose(at, spin.setFromAxisAngle(axis, Math.cos(angle) * -.42), size));
      }
      wave.instanceMatrix.needsUpdate = true;
      const mic = mics[v].userData.upper;
      mic.rotation.x = voice.pace * Math.sin(now / 90 + v) * .02;
      mic.scale.setScalar(1 + voice.pace * .05 * speech(voice.along, v * 1.3));
    });

    const half = Math.tan(camera.fov * Math.PI / 360), across = Math.max(reach * 2 + 196, 208 * aspect);
    const distance = across / 2 / (half * aspect), yaw = state.x * .16, pitch = .2 + state.y * .06;
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * distance, 72 + Math.sin(pitch) * distance, Math.cos(yaw) * Math.cos(pitch) * distance);
    camera.lookAt(0, 72, 0);
    camera.updateProjectionMatrix();
    const wide = reach + 190;
    Object.assign(key.shadow.camera, { left: -wide, right: wide, top: 210, bottom: -190, near: 60, far: 1100 });
    key.shadow.camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return busy;
  }

  function dispose() {
    scene.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); });
    environment.dispose();
    key.shadow.map?.dispose();
    renderer.dispose();
  }
  setTheme(theme);
  const compile = () => renderer.compileAsync(scene, camera);
  return { compile, state, enter, talk, hit, feel, setTheme, resize, render, dispose };
}
