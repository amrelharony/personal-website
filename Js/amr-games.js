/* Small games with Amr, on the page itself. Js/amr-mind.js loads this file when somebody wants to play, and lends him to the game.
 *
 *   ball    a crumpled paper. Whoever flicks it at him gets it back: he kicks it, heads it, or catches it and throws it. A click on it
 *           is a request to keep it up, and every click makes him go on for longer
 *   padel   the visitor clicks, and the ball flies there. On the left of him he plays a forehand, on the right a backhand, and above him
 *           a smash. As long as the ball is on its way back it can be played again
 *   light   red light, green light: while the pointer rests he sneaks up on it, and when it moves he has to stand still
 *
 * What he does is drawn, so the ball comes to him and not the other way round: every film says where and when he touches it, see TOUCH, and
 * from then on the ball flies so that it is there at that moment.
 * A game ends by itself when nobody plays any more, when the page scrolls, with Escape, and when the chat opens. His name shows the count.
 *
 *   const own = AmrGames.play('ball', tools)      tools: see play() in Js/amr-mind.js. waits: the paper only lies there until somebody
 *                                                 takes it, and then tools.begin() is called
 *   own.start(), own.stop() */
(() => {
  'use strict';
  if (window.AmrGames) return;
  const CONTROL = 'a[href],button,select,summary,input,textarea,label,canvas,video,iframe,[role=button]';
  const GRAVITY = 2300, LARGER = 1.55, PATIENCE = 14000;
  // Where he touches the ball in the pixels of his pictures, and how many ms after the film has begun. from: where the ball comes from.
  const TOUCH = {
    'kicks-the-ball-left': { at: [330, 1350], ms: 150, off: 305, from: -1 },
    'kicks-the-ball-right': { at: [860, 1345], ms: 320, off: 320, from: 1 },
    header: { at: [600, 30], ms: 470, off: 470, from: 0 },
    'catches-the-ball': { at: [480, 740], ms: 295, off: 0, from: 0 },
    'padel-forehand': { at: [0, 900], ms: 330 }, 'padel-backhand': { at: [985, 925], ms: 330 }, 'padel-smash': { at: [440, -70], ms: 430 },
  };
  // He keeps it up: when his feet and his knees touch the ball, and where. After 730 ms it begins again.
  const ROUND = 730, KEEPS = [[0, 230, 1285], [180, 700, 845], [370, 320, 835], [550, 770, 1275], [730, 230, 1285]];
  const PAPER = '<svg viewBox="-24 -24 48 48" width="100%" height="100%"><path d="M-17-9-8-18 3-19 13-14 19-4 17 8 9 17-3 19-14 14-19 3Z" fill="#fdfcf7" stroke="#8d9793" stroke-width="1.6" stroke-linejoin="round"/><path d="M-17-9-6-6-8-18M-6-6 5-9 3-19M5-9 13-14M5-9 9 3 19-4M9 3 17 8M9 3 2 10 9 17M2 10-3 19M2 10-9 5-14 14M-9 5-19 3M-9 5-6-6M9 3-6-6" fill="none" stroke="#aab4b0" stroke-width="1.5" stroke-linejoin="round"/><path d="M9 3 17 8 9 17 2 10ZM-9 5-14 14-19 3ZM5-9 13-14 19-4 9 3Z" fill="#d9dfdb" opacity=".75"/></svg>';
  const PADEL = '<svg viewBox="-24 -24 48 48" width="100%" height="100%"><circle r="20" fill="#d8ee4a" stroke="#7f9420" stroke-width="2.4"/><path d="M-15-13C-5-6-5 6-15 13M15-13C5-6 5 6 15 13" fill="none" stroke="#fff" stroke-width="3"/></svg>';
  const clamp = (x, low, high) => Math.min(high, Math.max(low, x)), any = list => list[Math.floor(Math.random() * list.length)];

  function play(kind, tools) {
    const { host, amr, spot, box } = tools, off = new AbortController(), timers = new Set(), now = () => performance.now(), name = host.querySelector('.amr-caption'), called = name?.textContent;
    const on = (target, types, action, how) => { for (const type of types.split(' ')) target.addEventListener(type, action, { signal: off.signal, passive: true, ...how }); };
    const after = (ms, action) => { const timer = setTimeout(() => { timers.delete(timer); if (!over) action(); }, ms); timers.add(timer); };
    let over = false, playing = false, frame = 0, last = now(), playedAt = now(), gone = 0, top = scrollY, count = 0, pointer = null, lookedAt = 0;
    const show = words => { if (name) name.textContent = words; };
    const middle = () => { const r = box(); return r.left + r.width / 2; };
    const look = (x, y) => { if (now() - lookedAt > 90) { lookedAt = now(); amr.look(x, y); } };

    // ---- the ball
    const ball = kind === 'light' ? null : document.createElement('i'), it = { x: 0, y: 0, vx: 0, vy: 0, turn: 0, spin: 0, state: 'gone', since: now(), aims: null };
    if (ball) {
      ball.className = 'amr-ball amr-ball-' + kind;
      ball.innerHTML = kind === 'ball' ? PAPER : PADEL;
      ball.setAttribute('aria-hidden', 'true');           // it is only there for the eye and the hand
      if (tools.waits) ball.classList.add('amr-ball-lies');
      document.body.append(ball);
    }
    const floor = () => spot(513, 1395)[1];
    const turnTo = state => { it.state = state; it.since = now(); };
    function throwFrom(x, y, vx, vy, state = 'free') { Object.assign(it, { x, y, vx, vy, spin: vx * .9, aims: null }); turnTo(state); }
    // So fast it has to start to be at that place after so many seconds.
    const speedTo = (x, y, s) => [(x - it.x) / s, (y - it.y) / s - GRAVITY * s / 2];
    function draw() {
      if (!ball) return;
      ball.hidden = it.state === 'gone' || it.state === 'held by him';
      ball.style.transform = `translate(${it.x.toFixed(1)}px, ${it.y.toFixed(1)}px) translate(-50%, -50%) rotate(${it.turn.toFixed(0)}deg)`;
    }
    function fall(dt) {
      it.vy += GRAVITY * dt;
      it.x += it.vx * dt;
      it.y += it.vy * dt;
      it.turn += it.spin * dt;
      if (it.aims) return;                                   // it is on its way to his foot or his racket
      const size = 11, low = floor() - size;
      if (it.y > low) {
        it.y = low;
        if (it.vy > 150) it.bounces = (it.bounces || 0) + 1;
        it.vy = it.vy > 150 ? -it.vy * (kind === 'ball' ? .42 : .66) : 0;
        it.vx *= kind === 'ball' ? .8 : .9;
        it.spin = it.vx * 5;
        if (!it.vy) { it.vx *= Math.exp(-3.4 * dt); it.spin = it.vx * 5; }
      }
      for (const [wall, side] of [[size, 1], [document.documentElement.clientWidth - size, -1]]) if ((it.x - wall) * side < 0) { it.x = wall; it.vx = Math.abs(it.vx) * .62 * side; it.spin *= -.6; }
      if (it.y < size && it.vy < 0) { it.y = size; it.vy *= -.4; }
    }
    // Where it will be in so many seconds, if nobody touches it.
    function later(s) {
      const low = floor() - 11, right = document.documentElement.clientWidth - 11;
      let { x, y, vx, vy } = it;
      for (let t = 0; t < s; t += .016) {
        vy += GRAVITY * .016; x += vx * .016; y += vy * .016;
        if (y > low) { y = low; vy = vy > 150 ? -vy * .42 : 0; vx *= vy ? .8 : .95; }
        if (x < 11 || x > right) vx *= -.62;
      }
      return [x, y];
    }
    // From now on it flies to where he will touch it.
    function aim(film, next, then = '') {
      const { at, ms } = TOUCH[film], [x, y] = spot(...at), [vx, vy] = speedTo(x, y, ms / 1000);
      Object.assign(it, { vx, vy, spin: vx, aims: { x, y, until: now() + ms, next } });
      tools.play(film + then).then(ended => { if (ended && !over && playing) tools.rest(); });
    }

    // ---- what goes for every game
    function step(time) {
      frame = requestAnimationFrame(step);
      const dt = clamp((time - last) / 1000, 0, .04);
      last = time;
      if (document.hidden) return;
      // Something else has come first, such as the chat, and he is not on the page.
      gone = tools.free() ? 0 : gone || now();
      if (gone) { if (!playing || now() - gone > 500) stop(); return; }
      if (it.state === 'free') {
        if (it.aims && now() >= it.aims.until) { const { x, y, next } = it.aims; Object.assign(it, { x, y, aims: null }); next(); } else fall(dt);
      }
      games[kind].step?.(dt, now());
      draw();
      if (playing && now() - playedAt > PATIENCE) stop();            // nobody plays any more
    }
    function begin() {
      if (playing) return;
      playing = true;
      playedAt = now();
      top = scrollY;
      tools.begin();
      host.classList.add('amr-plays');
      if (kind === 'ball') {
        ball.classList.remove('amr-ball-lies');
        document.documentElement.classList.add('amr-ball-game');
        tools.bring(['kicks-the-ball-left', 'kicks-the-ball-right', 'header', 'catches-the-ball', 'your-turn', 'keeps-the-ball-up']);
      }
      host.classList.remove('amr-nameless');
      host.style.setProperty('--amr-near', ((LARGER - 1) / .28).toFixed(2));
      amr.enlarge(LARGER);
    }
    function stop() {
      if (over) return;
      over = true;
      off.abort();
      cancelAnimationFrame(frame);
      for (const timer of timers) clearTimeout(timer);
      if (ball) { ball.classList.add('amr-ball-gone'); setTimeout(() => ball.remove(), 260); }
      if (playing) {
        show(called);
        host.classList.remove('amr-plays');
        document.documentElement.classList.remove('amr-ball-game');
        host.style.setProperty('--amr-near', '0');
        amr.enlarge(1);
      }
      tools.over();
    }
    // Where there is room for him and for what he swings: so many pixels of his pictures on each side.
    async function makeRoom(left, right) {
      // He is still growing, away from the side of the window where he stands.
      const unit = host.offsetHeight * LARGER / 1446, half = host.offsetWidth * LARGER / 2, x = tools.left ? box().left + half : box().right - half, wide = document.documentElement.clientWidth, to = clamp(x, Math.min(wide / 2, left * unit), Math.max(wide / 2, wide - right * unit));
      if (Math.abs(to - x) > 10) await tools.walk(tools.place[0] + to - x, { runs: Math.abs(to - x) > 150 });
    }

    const games = {
      // -------------------------------------------------------------- the crumpled paper
      ball: {
        start() {
          if (tools.waits) {               // out of his hand, where he has thrown it. Over a button or a link it would only be in the way
            const [x, y] = amr.place('left') || spot(200, 900);
            throwFrom(x, y, tools.left ? 170 : -210, -330);
            if (document.elementsFromPoint(...later(1.4)).some(el => el.closest(CONTROL) && !host.contains(el))) stop();
            return;
          }
          begin();
          show('Throw it!');
          const [x, y] = spot(tools.left ? 1500 : -500, 700);
          throwFrom(clamp(x, 40, innerWidth - 40), y, 0, -200);
          makeRoom(620, 430);
        },
        step(dt, time) {
          if (!playing) { if (time - it.since > 5000 && it.state !== 'held') stop(); return; }
          if (it.state === 'kept') return keep(time);
          if (it.state === 'held' || it.state === 'free') look(it.x, it.y);
          if (it.state !== 'free' || it.aims || amr.playing && amr.playing !== 'walk') return;
          // Which of his movements would meet it?
          const unit = box().height / 1446, best = Object.entries(TOUCH).filter(([film]) => !film.startsWith('padel') && tools.isReady(film)).map(([film, { at, ms, from }]) => {
            const [x, y] = later(ms / 1000), [tx, ty] = spot(...at), coming = !from || (it.x - middle()) * from > 0 && it.vx * from < 40;
            return [film, coming ? Math.hypot(x - tx, y - ty) / unit : Infinity];
          }).sort((a, b) => a[1] - b[1])[0];
          if (best && best[1] < (best[0] === 'header' ? 330 : 260) && time - it.since > 90) return meets(best[0]);
          // It lies somewhere else, so he goes there.
          if (Math.abs(it.vx) < 14 && !it.vy && time - it.since > 900 && !amr.playing) {
            const left = it.x < middle(), [x] = spot(...TOUCH[left ? 'kicks-the-ball-left' : 'kicks-the-ball-right'].at), far = it.x - x;
            it.since = time;
            if (Math.abs(far) > 12) tools.walk(tools.place[0] + far, { runs: Math.abs(far) > 150 });
          }
        },
      },
      // -------------------------------------------------------------- padel
      padel: {
        async start() {
          begin();
          show(matchMedia('(pointer: coarse)').matches ? 'Tap to play' : 'Click to play');
          tools.bring(['padel-ready', 'padel-forehand', 'padel-backhand', 'padel-smash', 'laughs-out-loud']);
          await makeRoom(900, 760);
          if (over) return;
          await tools.bring(['padel-ready']);
          if (!over) tools.play('padel-ready*');
          // Clicks on the links of the page stay what they are. On an iPhone an empty place gives no click, so the finger itself counts.
          let press = null;
          on(document, 'pointerdown', e => { press = e.isPrimary && !e.button && !e.target.closest?.(CONTROL) ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null; });
          on(document, 'pointercancel', () => { press = null; });
          on(document, 'pointerup', e => {
            if (press?.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 12) serve(e.clientX, e.clientY);
            press = null;
          });
        },
        step(dt, time) {
          if (it.state !== 'free') return;
          look(it.x, it.y);
          if (!it.aims && ((it.bounces || 0) > 2 || time - it.since > 2600)) { turnTo('gone'); if (count) { count = 0; show('Again?'); } }
        },
      },
      // -------------------------------------------------------------- red light, green light
      light: {
        start() {
          begin();
          pointer = tools.pointer;
          show('Step back!');
          tools.bring(['sneaks-up-left', 'sneaks-up-right', 'freezes-1', 'tries-to-catch-left', 'tries-to-catch-right', 'caught-it']);
          on(document, 'pointermove', e => {
            if (pointer && Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) < 3) return;
            pointer = { x: e.clientX, y: e.clientY, at: now() };
            playedAt = now();
            if (it.state === 'sneaks') freeze();
          });
          on(document.documentElement, 'pointerleave', () => { pointer = null; if (it.state === 'sneaks') freeze(); });
          turnTo('waits');
        },
        step(dt, time) {
          if (!pointer) return;
          look(pointer.x, pointer.y);
          const far = pointer.x - middle(), side = far < 0 ? 'left' : 'right', unit = box().height / 1446, high = Math.abs(pointer.y - spot(513, 500)[1]) > 430 * unit;
          if (it.state === 'catches') return;
          // At first the pointer is still where the game was chosen, and that may be right beside him.
          if (!apart) { if (!high && Math.abs(far) < 760 * unit) return; apart = true; show('Green light'); }
          if (!high && (Math.abs(far) < 620 * unit && time - pointer.at > 300 && it.state !== 'frozen' || it.state === 'sneaks' && Math.abs(far) < 560 * unit)) return grab(side);
          if ((it.state === 'waits' || it.state === 'frozen') && time - pointer.at > 650 && time - it.since > 500) sneak(far, side, unit);
        },
      },
    };

    // ---- the crumpled paper
    // He sends it back to where the visitor is, or anywhere on this side.
    function away(side, high = .74) {
      const x = pointer && (pointer.x - middle()) * side > 60 ? pointer.x : middle() + side * (170 + Math.random() * 170), wide = document.documentElement.clientWidth;
      const [vx, vy] = speedTo(clamp(x, 30, wide - 30), floor() - 40, high);
      throwFrom(it.x, it.y, vx, vy);
    }
    function meets(film) {
      const { ms, off: leaves } = TOUCH[film];
      aim(film, () => {
        if (film === 'catches-the-ball') {
          turnTo('held by him');
          return after(1080 - ms, () => tools.bring(['your-turn']).then(() => {
            if (over) return;
            tools.play('your-turn').then(() => { if (!over) tools.rest(); });
            after(540, () => { [it.x, it.y] = spot(300, 900); scored(); away(pointer && pointer.x > middle() + 90 ? 1 : -1, .62); });
          }));
        }
        turnTo('held');
        it.vx = it.vy = 0;
        after(leaves - ms, () => { scored(); away(film.endsWith('left') ? -1 : 1); });
      });
    }
    const scored = () => { show(String(++count)); };
    // Between two touches it flies in a bow, in the pixels of his pictures. The film and the ball go by the same clock.
    let keeps = null;
    function keep(time) {
      const t = time - keeps.since, round = t % ROUND, i = KEEPS.findIndex(([ms]) => ms > round), [t0, x0, y0] = KEEPS[i - 1], [t1, x1, y1] = KEEPS[i], way = (round - t0) / (t1 - t0);
      const touches = Math.floor(t / ROUND) * 4 + i;
      if (time < keeps.until) playedAt = time;                 // so long the visitor has asked for
      amr.fly('keeps-the-ball-up', round);
      [it.x, it.y] = spot(x0 + (x1 - x0) * way, y0 + (y1 - y0) * way - 4 * way * (1 - way) * 190 - 60);
      it.turn += 6;
      if (touches > keeps.touches) { keeps.touches = touches; scored(); if (time > keeps.until && i === 4) return drops(); }
    }
    function drops() {
      keeps = null;
      amr.fly();
      tools.rest();
      away(-1);
    }
    function keepUp() {
      if (keeps) { keeps.until += 1900; return; }
      if (!tools.isReady('keeps-the-ball-up')) { tools.bring(['keeps-the-ball-up']); return throwFrom(it.x, it.y, 0, -520); }
      const start = () => { keeps = { since: now(), until: now() + 2600, touches: 0 }; tools.play('keeps-the-ball-up'); turnTo('kept'); };
      const [x, y] = spot(230, 1285), [vx, vy] = speedTo(x, y, .42);
      Object.assign(it, { vx, vy, spin: vx, aims: { x, y, until: now() + 420, next: start } });
      turnTo('free');
    }
    if (kind === 'ball') {
      let grip = null;
      on(ball, 'pointerdown', e => {
        if (!e.isPrimary || e.button || it.state === 'held by him') return;
        e.preventDefault();
        if (tools.waits && !playing) begin();
        if (!playing) return;
        playedAt = now();
        grip = { id: e.pointerId, x: e.clientX, y: e.clientY, at: now(), way: 0, path: [[e.clientX, e.clientY, now()]] };
        try { ball.setPointerCapture(e.pointerId); } catch {}
        if (it.state === 'kept') return;
        it.aims = null;
        turnTo('held');
      }, { passive: false });
      on(ball, 'pointermove', e => {
        if (grip?.id !== e.pointerId) return;
        grip.way += Math.hypot(e.clientX - grip.x, e.clientY - grip.y);
        Object.assign(grip, { x: e.clientX, y: e.clientY });
        grip.path = [...grip.path.filter(([, , at]) => now() - at < 90), [e.clientX, e.clientY, now()]];
        if (grip.way < 5) return;
        if (it.state === 'kept') { keeps = null; amr.fly(); tools.rest(); turnTo('held'); }
        Object.assign(it, { x: e.clientX, y: Math.min(e.clientY, floor() - 11), vx: 0, vy: 0 });
      });
      on(ball, 'pointerup pointercancel', e => {
        if (grip?.id !== e.pointerId) return;
        const { way, path } = grip;
        grip = null;
        playedAt = now();
        if (way < 5) return keepUp();
        const [x0, y0, t0] = path[0], [x1, y1, t1] = path.at(-1), s = Math.max(.016, (t1 - t0) / 1000), fast = Math.hypot(x1 - x0, y1 - y0) / s, less = Math.min(1, 1900 / (fast || 1));
        throwFrom(it.x, it.y, (x1 - x0) / s * less, (y1 - y0) / s * less);
      });
      on(ball, 'click', e => e.stopPropagation());
      on(document, 'pointermove', e => { pointer = { x: e.clientX, y: e.clientY }; });
    }

    // ---- padel
    function serve(x, y) {
      if (it.aims) return;
      playedAt = now();
      const r = box(), near = middle(), high = y < r.top - 6, film = high ? 'padel-smash' : x < near ? 'padel-forehand' : 'padel-backhand';
      if (!tools.isReady(film)) return tools.bring([film]);
      if (it.state !== 'free') { count = 0; throwFrom(x, y, 0, 0); }          // a new ball, from where the visitor stands
      it.bounces = 0;
      // The longer it goes, the harder it gets for him.
      const misses = count > 3 && Math.random() < Math.min(.34, (count - 3) * .035), side = film === 'padel-forehand' ? -1 : film === 'padel-backhand' ? 1 : x < near ? -1 : 1;
      aim(film, () => {
        if (misses) {
          const [vx, vy] = [it.vx * .8, it.vy];
          throwFrom(it.x, it.y, vx, vy);
          show(`${count}! Your point`);
          count = 0;
          return after(420, () => tools.play(any(['laughs-out-loud', 'oops', 'clap'])).then(ready));
        }
        scored();
        away(side, film === 'padel-smash' ? .5 : .8);
      }, '>padel-ready*');
    }
    const ready = () => { if (!over && !it.aims) tools.play('padel-ready*'); };

    // ---- red light, green light
    let steps = 0, posed = 0, apart = false;          // apart: the pointer has been away from him
    // Where the pointer is almost straight above him there is no way to walk, so he jumps, a bit higher each time.
    function sneak(far, side, unit) {
      const [x0, y0] = tools.place, eye = spot(513, 500)[1], hair = spot(513, 60)[1], to = tools.fits([x0 + far - Math.sign(far) * 540 * unit, y0 + pointer.y - eye]);
      const goal = [to[0], Math.max(to[1], Math.min(0, y0 + 8 - hair))], own = ++steps, high = Math.abs(goal[1] - y0);
      const there = arrived => {
        if (over || own !== steps || !arrived) return;
        turnTo('waits');
        if (pointer) grab(pointer.x < middle() ? 'left' : 'right');
      };
      if (!tools.isReady('sneaks-up-' + side)) return;
      turnTo('sneaks');
      show('Green light');
      if (high > 60 && Math.abs(goal[0] - x0) < high * .5) {
        host.classList.add('amr-hops');
        amr.nudge('leap', 64);
        const part = Math.min(1, 150 / high);
        tools.put(goal.map((to, i) => Math.round([x0, y0][i] + (to - [x0, y0][i]) * part)));
        return after(400, () => { if (part === 1) there(true); else if (!over && own === steps) turnTo('waits'); });
      }
      tools.walk(goal[0], { gait: 'sneak' }, share => { if (own === steps) tools.put([null, y0 + (goal[1] - y0) * share]); }).then(there);
    }
    function freeze() {
      ++steps;
      turnTo('frozen');
      show('Red light');
      let next = posed;
      while (next === posed) next = 1 + Math.floor(Math.random() * 8);
      posed = next;
      tools.play('freezes-' + posed);
      tools.hold(true);
    }
    function grab(side) {
      ++steps;
      turnTo('catches');
      show('Got it!');
      tools.play('tries-to-catch-' + side).then(ended => ended && !over && tools.play('caught-it')).then(() => after(200, stop));
    }

    on(window, 'keydown', e => { if (e.key === 'Escape') stop(); });
    on(window, 'scroll', () => { if (Math.abs(scrollY - top) > innerHeight * .35) stop(); });
    on(window, 'resize', stop);
    return {
      stop,
      start() { games[kind].start(); if (!over) frame ||= requestAnimationFrame(step); },
    };
  }

  window.AmrGames = Object.freeze({ play, TOUCH, KINDS: ['ball', 'padel', 'light'] });
})();
