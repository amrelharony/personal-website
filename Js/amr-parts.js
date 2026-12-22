/* Amr put together from his 200 sprites.
 * Reads the folder Assets/amr-200, which "python amr_sprites.py pack" writes.
 *
 *   await AmrParts.load()              true when the pictures of the parts are ready, false if they can't be loaded
 *   AmrParts.has('hello')              true when this reaction can play
 *   AmrParts.reactionFor('wave')       the new reaction for one of the site's present reactions, here 'hello'.
 *                                      '200:tap' is the new reaction 'tap' itself, see Js/amr-sprite.js
 *   const amr = AmrParts.mount(host, { view: 'wide' })      the full body in both views, see VIEWS
 *   amr.play('hello')                  resolves to true at the end, or to false if something newer took over.
 *                                      He goes back to rest if this reaction can't play
 *   amr.play('walk', 4)                a reaction that repeats ends after so many rounds. Without a number it goes on
 *   amr.say('Hello there')             the mouth follows these letters. Call it for every piece of the answer
 *   amr.look(x, y)                     the eyes follow a point on the screen while he rests
 *   amr.partAt(x, y)                   'hair', 'face', 'hand', 'jacket' or 'shoes', or '' beside him
 *   amr.destroy()
 *
 * The rules for putting him together are the same as in figure() in amr_sprites.py. */
(() => {
  'use strict';
  if (window.AmrParts) return;
  const FOLDER = new URL('/Assets/amr-200/', document.baseURI);
  const VERSION = '3';                 // raise this whenever a file in the folder changes: Assets are cached for a year
  const VIEWS = {                      // the part of his 192 x 256 stage to show: left, top, width, height
    figure: [0, 0, 192, 256],
    wide: [-35, 0, 260, 256],          // with room for both arms stretched out
  };
  const REST = {
    head: 'head-front', eyes: '', brows: '', nose: '', mouth: '', torso: 'torso-front', legs: 'legs-stand',
    left: ['arm-down', 'hand-relaxed'], right: ['arm-down', 'hand-relaxed'], react: '', tilt: 0,
  };
  const LETTER_MS = 62, FADE_MS = 90;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const quiet = () => reduced.matches || !!navigator.connection?.saveData;
  const file = name => new URL(name + '?v=' + VERSION, FOLDER).href;
  const sheets = new Map();            // file name without ending -> promise of a decoded picture
  const ready = new Map();             // the same, once decoded
  let data, pending, letters, complete = false;

  function sheet(name) {
    if (!sheets.has(name)) {
      const image = new Image();
      image.src = file(data.files[name].name);
      sheets.set(name, image.decode().then(() => { ready.set(name, image); return image; }, () => { sheets.delete(name); return null; }));
    }
    return sheets.get(name);
  }
  function load() {
    pending ||= fetch(file('parts.json')).then(r => r.ok ? r.json() : Promise.reject()).then(async json => {
      data = json;
      letters = Object.entries(json.speech).flatMap(([mouth, list]) => list.split(' ').map(l => [l, mouth])).sort((a, b) => b[0].length - a[0].length);
      if (!(await Promise.all([sheet('face'), sheet('limbs')])).every(Boolean)) throw 0;
      return complete = true;
    }).catch(() => { data = pending = undefined; return false; });
    return pending;
  }
  const has = name => complete && !!data.reactions[name];
  const reactionFor = old => old.startsWith('200:') ? old.slice(4) :
    complete && Object.keys(data.reactions).find(name => data.reactions[name].replaces === old) || '';

  // One step lists only what changes. See step() in amr_sprites.py.
  function step(state, words) {
    const next = { ...state, left: [...state.left], right: [...state.right] };
    for (const word of words.split(' ')) {
      const [side, rest] = word.split(':');
      if (word === 'body') next.react = '';
      else if (word === 'face') next.eyes = next.brows = next.nose = next.mouth = '';
      else if (side === 'tilt') next.tilt = Number(rest);
      else if (rest) {
        const [first, second = ''] = rest.split('+');
        if (first.startsWith('arm-')) next[side] = [first, second];
        else next[side][1] = first;
      } else next[word.split('-')[0]] = word;
    }
    return next;
  }

  function draw(context, state, [left, top, width], pixels) {
    const zoom = pixels / width, { sprites, middle, neck, shoulder } = data;
    const start = () => context.setTransform(zoom, 0, 0, zoom, -left * zoom, -top * zoom);
    const turn = (degrees, [x, y] = [0, 0]) => { context.translate(x, y); context.rotate(degrees * Math.PI / 180); context.translate(-x, -y); };
    const put = name => {
      const part = sprites[name], picture = part && ready.get(part.file);
      if (picture) context.drawImage(picture, ...part.at, ...part.stage);
    };
    start();
    if (state.react) {
      const { file: name, cell } = sprites[state.react], picture = ready.get(name);
      if (picture) {
        context.drawImage(picture, cell % 4 * 384, (cell >> 2) * 512, 384, 512, 0, 0, 192, 256);
        return;
      }
    }
    const moves = sprites[state.torso].moves;
    const limb = side => {
      const [arm, hand] = state[side], { nudge: [x, y, degrees] = [0, 0, 0], wrist } = sprites[arm];
      const across = side === 'right' ? -moves.right[0] : moves.left[0];
      const place = (dx = 0, dy = 0) => {
        start();
        if (side === 'right') { context.translate(2 * middle, 0); context.scale(-1, 1); }
        context.translate(across + x + dx, moves[side][1] + y + dy);
        turn(degrees, shoulder);
      };
      place();
      put(arm);
      if (!hand || !wrist) return;
      // The hand lies in front of the sleeve, and the end of the sleeve in front of the hand.
      const [hx, hy, more] = sprites[hand].nudge || [0, 0, 0];
      place(hx, hy);
      context.translate(wrist[0], wrist[1]);
      turn(wrist[2] + more);
      put(hand);
      context.save();
      place();
      context.translate(wrist[0], wrist[1]);
      turn(wrist[2]);
      context.beginPath();
      context.rect(-12, .5, 24, 11.5);
      context.clip();
      place();
      put(arm);
      context.restore();
    };
    const behind = ['left', 'right'].filter(side => state[side][0] === 'arm-back');
    behind.forEach(limb);
    start();
    put(state.legs);
    put(state.torso);
    const [headX, headY, headTurn] = sprites[state.head].nudge || [0, 0, 0];
    context.translate(moves.neck[0] + headX, moves.neck[1] + headY);
    turn(state.tilt + headTurn, neck);
    put(state.head);
    if (state.head === 'head-front') for (const part of ['nose', 'mouth', 'eyes', 'brows']) put(state[part]);
    ['left', 'right'].filter(side => !behind.includes(side)).forEach(limb);
  }

  function mount(host, { view = 'figure' } = {}) {
    const canvas = document.createElement('canvas'), context = canvas.getContext('2d');
    const box = VIEWS[view];
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = `display:block;width:100%;height:auto;aspect-ratio:${box[2]}/${box[3]};pointer-events:none`;
    host.append(canvas);
    const before = document.createElement('canvas');    // the pose before, which fades out over the new one
    let state = REST, playing = '', gaze = '', lids = '', mouth = '', speech = [], run = 0, disposed = false;
    let finishPlay;
    function cancelPlay() {
      clearTimeout(stepTimer);
      finishPlay?.(false);
      finishPlay = undefined;
    }
    let stepTimer, blinkTimer, speechTimer, frame = 0, shown = '', changed = -FADE_MS;

    function paint(now) {
      frame = 0;
      if (disposed || !data) return;
      const wide = Math.round(canvas.clientWidth * Math.min(3, devicePixelRatio || 1));
      if (!wide) return;
      const high = Math.round(wide * box[3] / box[2]);
      if (canvas.width !== wide || canvas.height !== high) { canvas.width = before.width = wide; canvas.height = before.height = high; shown = ''; }
      const pose = [state.head, state.torso, state.legs, state.left, state.right, state.react, state.tilt].join();
      if (pose !== shown) {
        if (shown && !quiet()) {
          const copy = before.getContext('2d');
          copy.clearRect(0, 0, wide, high);
          copy.drawImage(canvas, 0, 0);
          changed = now;
        }
        shown = pose;
      }
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, wide, high);
      context.imageSmoothingQuality = 'high';
      draw(context, { ...state, eyes: state.eyes || lids || gaze, mouth: mouth || state.mouth }, box, wide);
      const left = 1 - (now - changed) / FADE_MS;
      if (left > 0) {
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.globalAlpha = Math.min(1, left);
        context.drawImage(before, 0, 0);
        context.globalAlpha = 1;
        refresh();
      }
    }
    const refresh = () => { frame ||= requestAnimationFrame(paint); };

    function rest() {
      playing = '';
      state = REST;
      refresh();
      if (data?.reactions.rest && !quiet()) play('rest');      // he breathes and shifts his weight
    }
    // He blinks on top of whatever he is doing, unless his eyes are busy with something else.
    function blink() {
      blinkTimer = setTimeout(() => {
        const { steps, end } = data?.reactions.blink || { steps: [], end: 0 };
        const next = i => {
          if (disposed || quiet()) return;
          lids = steps[i]?.[1] || '';
          refresh();
          if (i < steps.length) blinkTimer = setTimeout(next, (steps[i + 1]?.[0] ?? end) - steps[i][0], i + 1);
          else blink();
        };
        next(0);
      }, 5000 + Math.random() * 4000);
    }
    async function play(name, rounds = Infinity) {
      const id = ++run, reaction = data?.reactions[name];
      cancelPlay();
      if (disposed) return false;
      if (!reaction) { rest(); return false; }      // its sprites are not drawn yet
      playing = name === 'rest' ? '' : name;
      // The big drawings of the whole figure are only loaded for the reactions that need them.
      const names = reaction.steps.flatMap(([, words]) => words.split(' ')).filter(word => word.startsWith('react-'));
      const loaded = await Promise.all([...new Set(names.map(word => data.sprites[word].file))].map(sheet));
      if (id === run && !loaded.every(Boolean)) { rest(); return false; }
      if (id !== run || disposed) return false;
      let now = REST;
      const states = reaction.steps.map(([ms, words]) => [ms, now = step(now, words)]);
      if (quiet()) {                   // one still picture for visitors who switched motion off
        state = states[reaction.still][1];
        refresh();
        return new Promise(done => { finishPlay = done; stepTimer = setTimeout(() => { finishPlay = undefined; done(id === run); if (id === run) rest(); }, 1600); });
      }
      return new Promise(done => {
        finishPlay = done;
        const show = i => {
          if (id !== run || disposed) return done(false);
          state = states[i][1];
          refresh();
          const last = i === states.length - 1, until = last ? reaction.end : states[i + 1][0];
          stepTimer = setTimeout(() => {
            if (id !== run || disposed) return done(false);
            if (!last) return show(i + 1);
            if (reaction.loop !== null && --rounds > 0) return show(reaction.loop);
            finishPlay = undefined;
            done(true);
            rest();
          }, until - states[i][0]);
        };
        show(0);
      });
    }
    function say(text) {
      if (quiet() || !data) return;
      let words = text.toLowerCase();
      while (words) {
        const hit = letters.find(([l]) => words.startsWith(l));
        speech.push(hit ? hit[1] : '');
        words = words.slice(hit ? hit[0].length : 1);
      }
      speech = speech.slice(-90);      // a long piece of text at once must not make him talk for minutes
      if (speechTimer) return;
      const next = () => {
        const wanted = speech.shift();
        speechTimer = wanted === undefined || disposed ? 0 : setTimeout(next, LETTER_MS);
        if (wanted !== '' && wanted !== mouth) { mouth = wanted || ''; refresh(); }
      };
      next();
    }
    function onStage(x, y) {
      const r = canvas.getBoundingClientRect(), scale = r.width / box[2];
      return [(x - r.left) / scale + box[0], (y - r.top) / scale + box[1], scale];
    }
    function partAt(x, y) {
      if (!canvas.clientWidth) return '';
      const [sx, sy] = onStage(x, y), aside = Math.abs(sx - data.middle);
      if (sy < 0 || sy > 256) return '';
      if (sy < 24) return aside < 32 ? 'hair' : '';
      if (sy < 96) return aside < 36 ? 'face' : '';
      if (sy > 226) return aside < 44 ? 'shoes' : '';
      if (sy > 156 && aside > 33) return sy < 192 && aside < 60 ? 'hand' : '';
      return aside < 48 ? 'jacket' : '';
    }
    function look(x, y) {
      if (playing || quiet()) return;
      const [sx, sy, scale] = onStage(x, y), dx = (sx - 93) * scale, dy = (sy - 50) * scale, near = 26;
      const across = Math.abs(dx) > near ? (dx < 0 ? 'left' : 'right') : '', down = Math.abs(dy) > near ? (dy < 0 ? 'up' : 'down') : '';
      const eyes = across || down ? 'eyes-' + [down, across].filter(Boolean).join('-') : '';
      if (eyes !== gaze) { gaze = eyes; refresh(); }
    }
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refresh);
    watch?.observe(canvas);
    function motionChanged() {
      ++run;
      cancelPlay();
      clearTimeout(blinkTimer);
      clearTimeout(speechTimer);
      speechTimer = 0;
      speech = [];
      gaze = lids = mouth = '';
      rest();
      if (!quiet()) blink();
    }
    reduced.addEventListener?.('change', motionChanged);
    motionChanged();
    return {
      play, say, look, partAt, rest: () => { ++run; cancelPlay(); rest(); },
      hush: () => { speech = []; mouth = ''; clearTimeout(speechTimer); speechTimer = 0; refresh(); },
      destroy: () => { disposed = true; reduced.removeEventListener?.('change', motionChanged); ++run; cancelPlay(); for (const t of [stepTimer, blinkTimer, speechTimer]) clearTimeout(t); cancelAnimationFrame(frame); watch?.disconnect(); canvas.remove(); },
    };
  }

  window.AmrParts = Object.freeze({ load, has, reactionFor, mount, step, draw, VIEWS, REST });
})();
