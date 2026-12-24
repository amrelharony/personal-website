/* Ask Amr in the corner of the page.
 *
 * He starts as one small picture. When the page has loaded, his parts follow and he moves, see Js/amr-parts.js, and he begins to
 * notice what the visitor does on the page, see Js/amr-mind.js. This file wakes him and puts him to sleep, and it holds what a
 * press on him does, what the questions in the chat mean to him, and how he keeps his balance when the phone is tilted.
 * In the chat the same Amr only does what the chat asks for, see Js/mascot-assistant.js.
 *
 *   AmrSprite.mount(launcher)                   the figure in the corner
 *   AmrSprite.portrait(host, { fine: true })    only the figure, large and sharp: wake, play, say, look and so on
 *   AmrSprite.replyPose('Tell me a joke')       { pose: 'joke', said: true }, or null
 *   AmrSprite.keepStill(true)                   he stands still, here and in the chat, until the visitor wants him to move again */
(() => {
  'use strict';
  if (window.AmrSprite) return;
  const mounted = new WeakMap();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const saving = () => !!navigator.connection?.saveData;
  const page = document.documentElement, still = () => page.classList.contains('amr-still');
  const quiet = () => reduced.matches || saving() || still();
  const slow = () => /2g/.test(navigator.connection?.effectiveType || '');
  const saved = (store, key) => { try { return window[store].getItem(key); } catch { return null; } };
  const remember = (store, key, value) => { try { if (value) window[store].setItem(key, value); else window[store].removeItem(key); } catch {} };

  // The visitor can keep him still. The class tells the engine.
  const stillKey = 'amr-still-v1';
  if (saved('localStorage', stillKey)) page.classList.add('amr-still');
  function keepStill(on) {
    page.classList.toggle('amr-still', on);
    remember('localStorage', stillKey, on && '1');
    announceMotion();
    window.dispatchEvent(new Event('amr:still'));
  }

  // ---------------------------------------------------------------- may he feel how the phone is held?

  const motionKey = 'amr-tilt-v1';
  // Keep a working decision even in a private tab without persistent storage.
  let decision = saved('localStorage', motionKey);
  let offered = !!saved('sessionStorage', 'amr-tilt-offered');
  let permissionRequest = 0;
  const motionAvailable = () => !!(window.isSecureContext &&
    (matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints && !matchMedia('(hover: hover)').matches)) &&
    (window.DeviceOrientationEvent || window.DeviceMotionEvent) && !quiet());
  function motionStatus() {
    const available = motionAvailable();
    return { available, enabled: decision === 'on', offer: available && !decision && !offered };
  }
  function markOffered() {
    offered = true;
    remember('sessionStorage', 'amr-tilt-offered', '1');
  }
  function announceMotion() {
    window.dispatchEvent(new CustomEvent('amr:tilt', { detail: motionStatus() }));
  }
  function decide(value) {
    decision = value;
    remember('localStorage', motionKey, value);
    announceMotion();
  }
  async function enableMotion() {
    if (!motionAvailable()) return false;
    const request = ++permissionRequest;
    markOffered();
    try {
      // Both permissions must be requested within the originating tap on iOS.
      const grants = await Promise.all([window.DeviceOrientationEvent, window.DeviceMotionEvent].filter(Boolean).map(type => type.requestPermission?.() ?? 'granted'));
      if (request !== permissionRequest) return false;
      const allow = grants.every(v => v === 'granted');
      decide(allow ? 'on' : 'off');
      return allow;
    } catch {
      if (request === permissionRequest) decide('off');
      return false;
    }
  }
  function disableMotion() {
    ++permissionRequest;
    markOffered();
    decide('off');
  }
  window.addEventListener('storage', e => {
    if (e.key !== motionKey && e.key !== null) return;
    ++permissionRequest;
    decision = saved('localStorage', motionKey);
    announceMotion();
  });
  reduced.addEventListener?.('change', announceMotion);
  // This event also comes when only the speed of the network changes, so look whether the setting did.
  let wasSaving = saving();
  navigator.connection?.addEventListener?.('change', () => {
    if (saving() === wasSaving) return;
    wasSaving = saving();
    announceMotion();
    window.dispatchEvent(new Event('amr:data-mode'));
  });

  // ---------------------------------------------------------------- his answers

  // What a press on him does, and what comes when the same place is pressed again.
  const TOUCHES = {
    hair: ['pat', 'shades', 'shy', 'salute', 'joke'],
    face: ['boop', 'wink', 'peekaboo', 'sneeze', 'joke'],
    hand: ['high-five', 'fist-bump', 'guns', 'snap', 'clap'],
    jacket: ['jacket', 'hips', 'strong', 'love', 'thanks'],
    shoes: ['shoes', 'jump', 'dance', 'tiptoe', 'slip', 'run'],
    label: ['bird', 'celebrate', 'headphones', 'ta-da', 'coffee', 'sit-read', 'stretch'],
  };

  // What a question says to him, or is about. Used once its answer has come, and nothing of it is kept.
  const SAID = {
    thanks: /^(?:thanks?|thank you|شكرا|شكرًا)(?:[.!، ,؟]*| so much[.! ]*)$/iu,
    celebrate: /^(?:happy birthday(?: amr)?|it['’]s my birthday|today is my birthday|عيد ميلادي اليوم)[ .!🎂]*$/iu,
    hello: /^(?:hi|hello|hey|good morning|good evening|مرحبا|أهلا)(?:[ ,،]+(?:يا )?(?:amr|عمرو))?[.! ]*$/iu,
    goodbye: /^(?:bye|good ?bye|see you|good night|مع السلامة)(?:[ ,،]+(?:يا )?(?:amr|عمرو))?[.! ]*$/iu,
    comfort: /\b(?:sorry|upset|struggling|worried|lost|failed|hurt|sad|stuck|scared|trouble|stress(?:ed)?|unhappy)\b|حزين|قلقان|مشكلة/iu,
    joke: /\b(?:jokes?|make me laugh|tell me something funny)\b|نكتة|نكته|ضحكني/iu,
    me: /^(?:who (?:are you|is amr(?: elharony)?)|مين عمرو|إنت مين|من أنت)[?.!؟ ]*$/iu,
    love: /^(?:love (?:you|this)|you(?:'re| are) (?:great|amazing)|بحبك)[!. ]*$/iu,
    dance: /^(?:can you |please |let['’]s )?dance\b|ارقص/iu,
    clap: /\bI (?:just )?(?:passed|won|got (?:promoted|the job))\b|نجحت/iu,
    thumbs: /^(?:ok(?:ay)?|got it|perfect|great|nice|cool|تمام|ماشي)[!. ]*$/iu,
    guns: /^(?:wow|awesome|amazing|brilliant|excellent|let['’]s go|جامد|رائع)[!. ]*$/iu,
    doubt: /^(?:really|are you sure|is that true|seriously|متأكد|بجد)[?.!؟ ]*$/iu,
    'good-luck': /\bwish me luck\b|\bmy (?:interview|exam|first day)\b|ادعيلي/iu,
  };
  const ABOUT = {
    count: /\b(?:compare|versus|vs|difference between|mentoring|mentor|coaching|prepare|checklist|steps)\b|قارن|الفرق بين|خطوات|توجيه/iu,
    headphones: /\b(?:podcasts?|spotify|listen|audio|music)\b|بودكاست/iu,
    watch: /\b(?:book a|schedule|appointment|date and time)\b|موعد/iu,
    hips: /\b(?:achievements?|proud(?:est)?|awards?|success(?:es)?|strengths?)\b|إنجاز/iu,
    impressed: /\b(?:how many|results?|numbers|impact|growth)\b|كام|نتائج/iu,
    medal: /\b(?:certificates?|certifications?|certified|credentials?|qualifications?)\b|شهادات|شهادة/iu,
    sticky: /\b(?:agile at work|toolkit|scrum|kanban|sprints?|retrospectives?)\b|أجايل|سكرم/iu,
    books: /\b(?:books?|ebooks?|epub|author|comics?|chapters?)\b|كتاب|الكتب|مؤلف/iu,
    microphone: /\b(?:talks?|keynotes?|conferences?|speaking|speaker|panels?)\b|محاضرات|مؤتمر/iu,
    mail: /\b(?:e-?mail|newsletters?)\b|إيميل|النشرة/iu,
    call: /\b(?:contact|phone|reach you)\b|تواصل|رقم/iu,
    small: /\b(?:calculat\w*|estimate|how much|pricing|budget)\b|احسب|التكلفة/iu,
    search: /\b(?:find|look up|research|search)\b|ابحث/iu,
    type: /\b(?:code|coding|python|sql|software|tech stack|programming)\b|برمجة/iu,
    lantern: /\b(?:ramadan|eid)\b|رمضان/iu,
    coffee: /\bcoffee\b|قهوة/iu,
  };
  function replyPose(question) {
    const text = question.trim();
    for (const [group, said] of [[SAID, true], [ABOUT, false]]) for (const [pose, words] of Object.entries(group)) if (words.test(text)) return { pose, said };
    return null;
  }

  // ---------------------------------------------------------------- how the phone moves

  // Keep the full three-axis pose independent of the occasional long gesture.
  // Integrate short turns between orientation updates. The screen's gravity
  // reference preserves a held pose without accumulating sensor drift.
  function createGyro() {
    const vector = { x: 0, y: 0, z: 0 };
    const angles = { x: 0, y: 0, z: 0 };
    const pose = { x: 0, y: 0, z: 0 };
    const bound = v => Math.min(1,Math.max(-1,v));
    function center() {
      angles.x = angles.y = angles.z = 0;
      vector.x = vector.y = vector.z = 0;
      pose.x = pose.y = pose.z = 0;
    }
    let previous = -Infinity, live = -Infinity, screenAngle = 0;
    let axis = '', arc = 0, peak = 0, started = 0, count = 0;
    let quietSince = 0, blockedUntil = 0, settling = false;
    function endArc() {
      axis = '';
      arc = peak = count = 0;
    }
    function reset() {
      center();
      previous = live = -Infinity;
      quietSince = blockedUntil = 0;
      settling = false;
      endArc();
    }
    function smooth(value, speed, mix) {
      const target = Math.sign(speed) * Math.min(1, Math.max(0, Math.abs(speed) - 3) / 82);
      return value + (target - value) * mix;
    }
    function follow(key, speed, dt, reference) {
      const hasAnchor=Number.isFinite(reference);
      const error=hasAnchor ? reference-angles[key] : -angles[key];
      const tau=hasAnchor ? 146 : 1650;
      const step=Math.sign(speed)*Math.max(0,Math.abs(speed)-2)*dt/1000;
      angles[key]=Math.min(42,Math.max(-42,angles[key]+step+error*(1-Math.exp(-dt/tau))));
      const displacement=Math.sign(angles[key])*Math.max(0,Math.abs(angles[key])-1.6);
      pose[key]=bound(displacement/29 + .23*vector[key]);
    }
    function sample(rate, now, angle = 0, anchor) {
      if (!rate || !Number.isFinite(now) ||
          ![rate.alpha, rate.beta, rate.gamma].some(Number.isFinite)) return null;
      const gap = now - previous;
      if (gap < 1) return null;
      if (screenAngle !== angle || gap > 170) {
        endArc();
        center();
        if (screenAngle !== angle && Number.isFinite(previous)) blockedUntil = now + 600;
        screenAngle = angle;
      }
      previous = now;
      const dt = gap > 170 ? 0 : Math.min(48, gap);
      const theta = angle * Math.PI / 180, c = Math.cos(theta), s = Math.sin(theta);
      const beta = Number.isFinite(rate.beta) ? rate.beta : 0;
      const gamma = Number.isFinite(rate.gamma) ? rate.gamma : 0;
      const x = gamma * c + beta * s;
      const y = beta * c - gamma * s;
      const z = Number.isFinite(rate.alpha) ? -rate.alpha : 0;
      const magnitude = Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
      if (magnitude > 720) { endArc(); return null; }
      if (magnitude >= 5) live = now;
      const mix = 1 - Math.exp(-dt / 72);
      vector.x = smooth(vector.x, x, mix);
      vector.y = smooth(vector.y, y, mix);
      vector.z = smooth(vector.z, z, mix);
      follow('x',x,dt,anchor?.x);
      follow('y',y,dt,anchor?.y);
      follow('z',z,dt,anchor?.z);

      // Suppress the trip back to centre. A sustained spin gets one response.
      if (magnitude < 15) {
        if (!quietSince) quietSince = now;
        if (now - quietSince > 140) { settling = false; endArc(); }
        return null;
      }
      quietSince = 0;
      if (settling || now < blockedUntil || !dt) return null;
      const next = Math.abs(z) === magnitude ? 'z' : Math.abs(x) === magnitude ? 'x' : 'y';
      const speed = next === 'z' ? z : next === 'x' ? x : y;
      if (axis !== next || speed * arc < 0 || now - started > 720) {
        endArc();
        started = now;
        axis = next;
      }
      arc += speed * dt / 1000;
      peak = Math.max(peak, magnitude);
      count++;
      const quick = axis === 'z' && peak >= 195;
      if (count < 4 || now - started < 50 || peak < 85 || Math.abs(arc) < (quick ? 55 : 43)) return null;
      const right = arc > 0;
      const gesture = quick ? 'twist' : axis === 'z' ? (right ? 'turn-right' : 'turn-left') :
        axis === 'x' ? (right ? 'sweep-right' : 'sweep-left') :
        (right ? 'pitch-forward' : 'pitch-back');
      endArc();
      blockedUntil = now + 3800;
      settling = true;
      return gesture;
    }
    return { sample, vector, pose, reset, active: now => now - live < 530 ||
      (now - previous < 180 && Math.max(Math.abs(pose.x),Math.abs(pose.y),Math.abs(pose.z))>.035) };
  }

  // How the phone is held and turned. feel(x, y) gets it all the time, both from -1 to 1, and gesture() the bigger movements.
  function followDevice(feel, gesture, canRespond) {
    const rad = Math.PI / 180;
    let baseline, upright, gravitySign, orientation;
    let flat = false, lastGesture = -Infinity, lastPickup = -Infinity;
    let heading, invertedSince, faceDownSince;
    const peaks = new Map();
    const gyro = createGyro();
    let tilt = null, turning = false, felt = '';
    let anchor, calibrateUntil = 0;
    let motionBlockedUntil = 0;
    // The gyro knows the tilt as well, and follows a quick turn. Without one the tilt has to do.
    function balance() {
      const { x, y, z } = gyro.pose, lean = turning ? Math.min(1, Math.max(-1, x + .55 * z)) : tilt?.roll || 0, nod = turning ? y : tilt?.pitch || 0;
      const now = lean.toFixed(2) + ' ' + nod.toFixed(2);
      if (now !== felt) { felt = now; feel(lean, nod); }
    }
    // Upright again while the visitor scrolls or touches him.
    function settle() {
      tilt = null;
      turning = false;
      balance();
    }
    function cue(pose) {
      const now = performance.now();
      if (now - lastGesture < (pose === 'pickup' ? 2600 : 4500)) return;
      if (pose === 'pickup') {
        if (now - lastPickup < 30000) pose = 'pickup-again';
        lastPickup = now;
      }
      lastGesture = now;
      gesture(pose);
    }
    function screenAngle() {
      // Some phone WebKit builds report a landscape-native screen even in
      // portrait. Use the phone's own rotation when the two axes disagree.
      const angle = screen.orientation?.angle;
      const phone = window.orientation;
      if (Number.isFinite(phone) && (angle == null ||
          (Math.abs(angle - phone) % 180 === 90 && Math.min(screen.width, screen.height) < 600))) return phone * rad;
      return (angle ?? 0) * rad;
    }
    function playTurn(angles, up, z) {
      const now = performance.now();
      // A brief pass through landscape isn't a flip. Wait for the reader to
      // return to a position where they can see the gesture.
      if (up < -.75) invertedSince ??= now;
      else if (invertedSince != null) {
        if (now - invertedSince >= 500) cue('peek');
        invertedSince = undefined;
      }
      if (z < -.75) faceDownSince ??= now;
      else if (faceDownSince != null) {
        if (now - faceDownSince >= 500) cue('peek');
        faceDownSince = undefined;
      }
      // A turn of a phone that lies face up. Single compass jumps and ordinary
      // turns between portrait and landscape must not count.
      if (!angles || z < .83 || gyro.active(now)) { heading = null; return; }
      const angle = angles.alpha / rad;
      const step = heading && ((angle - heading.angle + 540) % 360) - 180;
      if (!heading || now - heading.last > 140 || now - heading.start > 640 ||
          Math.abs(step) > 35 || step * Math.sign(heading.arc) < -3) {
        heading = { angle, start: now, last: now, arc: 0 };
        return;
      }
      heading.angle = angle;
      heading.last = now;
      heading.arc += step;
      if (now - heading.start >= 100 && Math.abs(heading.arc) >= 46) {
        heading = null;
        cue('spin');
      }
    }
    function leanFromGravity(x, y, z, angles) {
      const angle = screenAngle();
      const side = x * Math.cos(angle) + y * Math.sin(angle);
      const up = y * Math.cos(angle) - x * Math.sin(angle);
      const pitch = Math.atan2(up, z) / rad;
      const now = performance.now();
      if (baseline?.angle !== angle || now < calibrateUntil) {
        if (baseline && baseline.angle !== angle) {
          gyro.reset();
          motionBlockedUntil = calibrateUntil = now + 720;
          cue('look-around');
        }
        baseline = { angle, side, pitch };
        heading = null;
        upright = undefined;
        flat = false;
      }
      let offset = side - baseline.side;
      // At a steep reading angle even a large turn can leave gravity unchanged.
      // Compare screen normals in the original device frame instead. Paired
      // alpha/gamma jumps cancel out when the phone passes through vertical.
      if (!angles || Math.abs(z) >= .72) upright = undefined;
      else {
        upright ??= angles;
        const turn = angles.alpha - upright.alpha;
        const nx = Math.sin(angles.g), ny = -Math.sin(angles.b) * Math.cos(angles.g);
        const rx = nx * Math.cos(turn) - ny * Math.sin(turn);
        const ry = nx * Math.sin(turn) + ny * Math.cos(turn);
        const rz = z * Math.cos(upright.b) - ry * Math.sin(upright.b);
        const right = rx * Math.cos(upright.g) - rz * Math.sin(upright.g);
        const down = -ry * Math.cos(upright.b) - z * Math.sin(upright.b);
        const across = right * Math.cos(angle) + down * Math.sin(angle);
        if (Math.abs(across) > Math.abs(offset) && (Math.abs(offset) < .05 || across * offset > 0)) {
          offset += (across - offset) * Math.min(1, (.72 - Math.abs(z)) / .42);
        }
      }
      // On an upright phone the side reading is wheel roll, and while
      // screen-up it is lateral tilt. The gyro supplies the missing axis.
      const lateral = Math.asin(Math.max(-1, Math.min(1, offset))) / rad;
      const uprightWeight = Math.min(1, Math.max(0, (Math.abs(up) - .35) / .50));
      const relativePitch = ((pitch - baseline.pitch + 540) % 360) - 180;
      anchor = { x: lateral * (1 - .55 * uprightWeight), y: relativePitch, z: lateral * uprightWeight };
      const unit = v => Math.sign(v) * Math.min(1, Math.max(0, Math.abs(v) - 2) / 20);
      tilt = canRespond() && now >= motionBlockedUntil && up > -.75 && z > -.75 ? { roll: unit(lateral), pitch: unit(anchor.y) } : null;
      balance();
      playTurn(angles, Math.min(y, up), z);
      if (up < -.75 || z < -.75) flat = false;
      else if (z > .94) flat = true;
      if (flat && up > .68) {
        flat = false;
        calibrateUntil = motionBlockedUntil = now + 580;
        gyro.reset();
        settle();
        cue('pickup');
      }
    }
    function orient({ alpha, beta, gamma }) {
      if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return;
      const b = beta * rad, g = gamma * rad;
      const x = Math.sin(g) * Math.cos(b), y = Math.sin(b), z = Math.cos(g) * Math.cos(b);
      orientation = { time: performance.now(), x, y, z, angle: screenAngle() };
      leanFromGravity(x, y, z, Number.isFinite(alpha) ? { alpha: alpha * rad, b, g } : undefined);
    }
    function move(event) {
      // Setup has already checked both permissions. A browser can advertise
      // orientation but send just one sample. Use valid gravity if updates stall.
      const now = performance.now();
      const gravity = event.accelerationIncludingGravity;
      if (gravity && (!orientation || now - orientation.time >= 600)) {
        const { x, y, z } = gravity;
        const length = Math.hypot(x, y, z);
        if (length > 8 && length < 11.5 && [x, y, z].every(Number.isFinite)) {
          const angle = screenAngle();
          const up = y * Math.cos(angle) + x * Math.sin(angle);
          gravitySign ??= Math.sign(Math.abs(z) > 3 ? z : up) || 1;
          const scale = gravitySign / length;
          const gx = -x * scale, gy = y * scale, gz = z * scale;
          // A steady held turn can also stop orientation events. Preserve it
          // until a genuine change, then let gravity carry the same calibration.
          if (!orientation || orientation.angle !== angle ||
              Math.hypot(gx - orientation.x, gy - orientation.y, gz - orientation.z) > .05) {
            orientation = undefined;
            leanFromGravity(gx, gy, gz);
          }
        }
      }
      // Rotation speed is independent of the lean from gravity. It never competes
      // with a pickup, a shake, a phone that lies on its face or a finger on him.
      const rate = event.rotationRate;
      if (rate && [rate.alpha, rate.beta, rate.gamma].some(Number.isFinite)) {
        if (now < motionBlockedUntil || !canRespond() || invertedSince != null || faceDownSince != null) {
          turning = false;
          gyro.reset();
        } else {
          const next = gyro.sample(rate, now, screenAngle() / rad, anchor);
          turning = gyro.active(now);
          if (next && !(flat && next.startsWith('pitch')) && now - lastGesture >= 2300 &&
              !Array.from(peaks.values()).some(p => now - p.time < 240)) gesture(next);
        }
        balance();
      }
      // Two quick reversals on one axis distinguish a shake from a single bump.
      for (const axis of ['x', 'y', 'z']) {
        const value = event.acceleration?.[axis] ?? event.accelerationIncludingGravity?.[axis];
        if (!Number.isFinite(value) || Math.abs(value) < 12) continue;
        const peak = peaks.get(axis);
        if (!peak || now - peak.time > 360) peaks.set(axis, { value, time: now, count: 1 });
        else if (value * peak.value < 0 && now - peak.time > 45) {
          peaks.set(axis, { value, time: now, count: peak.count + 1 });
          if (peak.count >= 2) {
            peaks.clear();
            cue('shake');
            return;
          }
        }
      }
    }
    window.addEventListener('deviceorientation', orient, { passive: true });
    window.addEventListener('devicemotion', move, { passive: true });
    return {
      settle,
      stop() {
        window.removeEventListener('deviceorientation', orient);
        window.removeEventListener('devicemotion', move);
        gyro.reset();
        settle();
      },
    };
  }

  // ---------------------------------------------------------------- the figure

  // The engine, his joints and his first pictures are about 200 kB. About 600 kB more come when somebody moves on the page, and
  // the rest when it is needed. The large ones for the chat are 800 kB, without the poses of his whole body, which only come when
  // somebody touches him there or asks for a joke.
  const scripts = {};
  // Resolves to what the script brings, or to undefined if it doesn't come. Then the next call tries again.
  function bring(name, src) {
    return window[name] ? Promise.resolve(window[name]) : scripts[name] ||= new Promise((done, failed) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = done;
      script.onerror = failed;
      document.head.append(script);
    }).then(() => window[name], () => { delete scripts[name]; });
  }
  // also: more reactions or sheets than those that come by themselves, see bring() in Js/amr-parts.js.
  async function loadParts({ fine = false, all = true, also } = {}) {
    if (saving()) return false;
    const engine = await bring('AmrParts', '/Js/amr-parts.js'), large = fine && !slow(), ready = !!engine && await engine.load({ fine: large, all });
    if (ready && also) engine.bring(also, large);
    return ready;
  }

  // Amr as one small picture, who moves as soon as his parts are here. What he is asked for until then, he does afterwards.
  // above: how much room he needs over his head, in the pixels of his pictures.
  function portrait(host, { fine = false, above = 0 } = {}) {
    const figure = document.createElement('span'), picture = document.createElement('img');
    figure.className = 'amr-figure';
    figure.setAttribute('aria-hidden', 'true');
    picture.alt = '';
    picture.src = '/Assets/amr-natural/amr.webp';
    figure.append(picture);
    host.append(figure);
    let amr = null, asked = null, waking = null, gone = false;
    function forget() {
      asked?.done(false);
      asked = null;
    }
    // Resolves to true when he can move. The large pictures do for a small figure as well.
    function wake(parts) {
      if (amr) return Promise.resolve(true);
      return waking ||= loadParts(parts).then(ready => {
        waking = null;
        if (!ready || gone || saving()) return false;
        amr = window.AmrParts.mount(figure, { fine, above });
        amr.shown.then(() => picture.remove());
        if (asked) amr.play(asked.name, asked.rounds).then(asked.done);
        asked = null;
        return true;
      });
    }
    function play(name, rounds) {
      forget();
      if (amr) return amr.play(name, rounds);
      return new Promise(done => { asked = { name, rounds, done }; });
    }
    function sleep() {
      forget();
      amr?.destroy();
      amr = null;
      figure.append(picture);
    }
    return {
      wake, play, sleep,
      rest() { forget(); amr?.rest(); },
      hold: on => amr?.hold(on),
      say: text => amr?.say(text),
      hush: () => amr?.hush(),
      look: (x, y) => amr?.look(x, y),
      glanceAway: () => amr?.glanceAway(),
      lean: (x, y) => amr?.lean(x, y),
      ride: speed => amr?.ride(speed),
      swing: angle => amr?.swing(angle),
      walk: (far, move, how) => amr ? amr.walk(far, move, how) : Promise.resolve(false),
      get walks() { return !!amr?.walks; },
      point: (x, y) => amr?.point(x, y),
      nudge: (what, much) => amr?.nudge(what, much),
      enlarge: times => amr?.enlarge(times),
      partAt: (x, y) => amr?.partAt(x, y) || '',
      element: figure,
      get awake() { return !!amr; },
      get playing() { return amr?.playing || asked?.name || ''; },
      destroy() { gone = true; sleep(); figure.remove(); },
    };
  }

  // ---------------------------------------------------------------- in the corner of the page

  // What he does when the phone moves. For everything else he keeps his balance.
  const MOVED = { pickup: 'hello', 'pickup-again': 'read', peek: 'peek', spin: 'dizzy', twist: 'dizzy', 'look-around': 'look', shake: 'startle' };
  const INVITES = ['hello', 'ask-me', 'come', 'wink', 'idea', 'ask-you'];
  // What an invitation may interrupt.
  const CALM = ['there', 'show', 'this-one', 'tiptoe', 'look-low', 'lean-in', 'turned-left', 'turned-right', 'aside-left', 'aside-right', 'folded', 'lean', 'joined', 'behind'];

  function mount(host) {
    mounted.get(host)?.destroy();
    // Over his head there is room for his umbrella and his balloons.
    const amr = portrait(host, { above: 640 });
    const abort = new AbortController(), opts = { signal: abort.signal, passive: true };
    let disposed = false, visible = false, open = false, hold = null, sensors = null, wish = null, mind = null;
    let lastScroll = -Infinity, releaseUntil = 0, sweeps = 0;
    const timers = {};
    const later = (name, ms, action) => { clearTimeout(timers[name]); timers[name] = setTimeout(action, ms); };
    const now = () => performance.now();
    const live = () => !disposed && !open && visible && !document.hidden && host.isConnected;
    const free = () => live() && !quiet() && !hold && amr.awake;
    const editing = () => document.activeElement?.matches('input,textarea,select,[contenteditable=true]');
    // He leans when the phone is tilted, and when the visitor turns something on the page.
    const leans = { phone: [0, 0], page: [0, 0] };
    const lean = by => (x, y) => { leans[by] = [x, y]; amr.lean(leans.phone[0] + leans.page[0], leans.phone[1] + leans.page[1]); };
    // On the first page of a visit he is outside and walks in when he can. When he left the last page on his skateboard, he is outside
    // as well and comes in on it, and else he starts where he was. Js/amr-mind.js moves him from there.
    let visit = null;
    try { visit = JSON.parse(saved('sessionStorage', 'amr-visit-v1')); } catch {}
    const appear = () => host.classList.remove('amr-outside');
    if (!quiet() && !slow()) {
      if (!visit || visit.rides) host.classList.add('amr-outside');
      if (visit?.at) host.style.setProperty('--amr-shift', visit.at + 'px');
    } else if (visit?.home?.[0]) host.style.setProperty('--amr-shift', visit.home[0] + 'px');
    if (visit?.home?.[1]) host.style.setProperty('--amr-lift', visit.home[1] + 'px');         // where the visitor has put him

    // His body comes first, and then his mind. Resolves to true when he can move.
    async function rise(parts) {
      const thoughts = quiet() ? null : bring('AmrMind', '/Js/amr-mind.js'), mindful = await amr.wake(parts) && await thoughts;
      if (disposed || !amr.awake) return false;
      if (!quiet()) mind ||= mindful?.watch(host, amr, { free, load: () => loadParts(), lean: lean('page') });
      return true;
    }
    // He wakes when the page itself is done, and gets the rest of his pictures a little later, or as soon as the visitor does something.
    function wake() {
      if (amr.awake || quiet() || slow() || !live()) return;
      later('appear', visit ? 2500 : 9000, () => { if (!amr.awake) appear(); });         // nobody waits longer than that for him
      // On the second page of a visit his pictures are already here, so he gets all of them at once.
      const start = () => {
        if (live()) rise({ all: !!visit }).then(ready => {
          if (!ready) appear();
          if (!ready || !live()) return;
          begin(visit && !visit.rides ? 200 : 60);
          later('more', 9000, () => { if (live()) loadParts(); });
        });
      };
      if (document.readyState !== 'complete') window.addEventListener('load', () => later('wake', 60, start), { once: true, signal: abort.signal });
      else if (window.requestIdleCallback) requestIdleCallback(start, { timeout: 1200 });
      else later('wake', 300, start);
    }
    // Somebody wants something from him: wake him if he sleeps, and get all his pictures.
    function call() {
      rise();
      loadParts();
    }
    // First what the chat asked for while he was not there yet, or else a greeting.
    let greeted = false;
    function begin(wait) {
      const next = wish;
      wish = null;
      if (next) { appear(); amr.play(next, 1); }
      else if (!greeted) later('greet', wait, () => { greeted = true; mind?.welcome(); });
    }
    function react(name) {
      if (disposed) return;
      if (name === 'rest') { wish = null; amr.rest(); }
      else if (!live() || !amr.awake) wish = name;
      else { appear(); amr.play(name, 1); }
    }

    // ---- a finger on him
    function targetAt(event) {
      if (event.target.closest?.('.amr-caption')) return 'label';
      const part = amr.partAt(event.clientX, event.clientY);
      if (part) return part;
      const box = host.getBoundingClientRect(), y = (event.clientY - box.top) / box.height;
      return y < .2 ? 'hair' : y < .4 ? 'face' : y < .68 ? 'jacket' : y < 1 ? 'shoes' : 'label';
    }
    let lastZone = '', lastRelease = -Infinity, times = 0;
    function endHold(cancel = false) {
      if (!hold) return;
      const { active, listeners, since, carried } = hold;
      hold = null;
      clearTimeout(timers.hold);
      listeners.abort();
      amr.hold(false);
      if (carried) {
        mind?.drop();
        releaseUntil = now() + 580;           // that was no click
        return;
      }
      // He answers to a finger before a long press begins. Somebody who only presses slowly wants the chat, and gets it.
      if (active && now() - since > 450 || cancel) releaseUntil = now() + 580;
      if (active) lastRelease = now();
      if (cancel && active) amr.rest();
    }
    function onDown(event) {
      if (!event.isPrimary || event.button !== 0) return;
      endHold(true);
      releaseUntil = 0;
      if (!live() || quiet()) return;
      clearTimeout(timers.hover);
      clearTimeout(timers.greet);
      sensors?.settle();
      appear();
      const zone = targetAt(event), listeners = new AbortController();
      const options = { signal: listeners.signal, passive: true, capture: true };
      amr.look(event.clientX, event.clientY);
      amr.nudge('dip', 1);
      hold = { listeners, active: false, since: now() };
      later('parts', 120, () => { if (hold) call(); });         // a short tap opens the chat, which brings the large pictures
      later('hold', 220, () => {
        if (!hold || !live()) return;
        times = zone === lastZone && now() - lastRelease < 5200 ? times + 1 : 0;
        lastZone = zone;
        hold.active = true;
        amr.play(TOUCHES[zone][times % TOUCHES[zone].length], 1);
        amr.hold(true);
      });
      // Whoever moves the pointer now carries him. A finger that goes up or down at once wants to move the page, not him.
      window.addEventListener('pointermove', e => {
        if (e.pointerId !== event.pointerId || !hold) return;
        if (hold.carried) return mind?.follow(e.clientX, e.clientY);
        const touch = e.pointerType === 'touch', dx = Math.abs(e.clientX - event.clientX), dy = Math.abs(e.clientY - event.clientY), way = Math.hypot(dx, dy);
        if (way > (touch ? 9 : 5) && (!touch || hold.active || dx > dy) && mind) {
          clearTimeout(timers.hold);
          amr.hold(false);
          if (hold.carried = mind.carry(event)) {
            try { host.setPointerCapture(event.pointerId); } catch {}
            return mind.follow(e.clientX, e.clientY);
          }
        }
        if (way > 12) endHold(true);
      }, options);
      for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, e => {
        if (e.pointerId === event.pointerId) endHold(type === 'pointercancel');
      }, options);
      // Focus changes inside the window are normal during a press.
      window.addEventListener('blur', e => { if (e.target === window) endHold(true); }, options);
    }
    // He perks up at once, and once in a while he invites them, when he is done with what he does.
    let nextInvite = 0;
    function onHover(event) {
      if (event.pointerType !== 'mouse' || event.buttons || quiet()) return;
      amr.nudge('notice', 1);
      call();
      loadParts({ fine: true, all: false });      // the chat may be next
      later('hover', 110, invite);
    }
    function invite() {
      if (!host.matches(':hover') || now() < nextInvite) return;
      if (amr.playing && !CALM.includes(amr.playing)) later('hover', 300, invite);
      else if (mind?.answer(INVITES)) nextInvite = now() + 7000;
    }

    // ---- how the phone is held
    function syncMotion() {
      if (decision === 'on' && live() && motionAvailable()) {
        sensors ||= followDevice(lean('phone'), name => {
          if (now() - lastScroll < 480 || amr.playing && !['pickup', 'pickup-again', 'shake'].includes(name)) return;
          mind?.answer([MOVED[name] || (++sweeps % 4 ? 'balance' : 'slip')]);
        }, () => !hold && now() - lastScroll > 500 && !editing());
      } else {
        sensors?.stop();
        sensors = null;
      }
    }

    // ---- comes and goes
    function reset() {
      for (const timer of Object.values(timers)) clearTimeout(timer);
      endHold(true);
      if (quiet()) host.removeAttribute('aria-keyshortcuts');
      else host.setAttribute('aria-keyshortcuts', 'Shift+Enter Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown Shift+Home');
      syncMotion();
      if (quiet()) {
        mind?.stop();
        mind = null;
        amr.sleep();
        appear();
      }
      if (!live()) return;
      if (amr.awake) begin(900);
      else wake();
    }
    function setOpen(isOpen) {
      if (disposed || open === !!isOpen) return;
      open = !!isOpen;
      wish = null;
      host.style.visibility = open ? 'hidden' : '';
      host.style.pointerEvents = open ? 'none' : '';
      if (open) host.setAttribute('aria-hidden', 'true');
      else host.removeAttribute('aria-hidden');
      if (open) amr.rest();
      reset();
    }
    function destroy() {
      if (disposed) return;
      disposed = true;
      reset();
      abort.abort();
      observer?.disconnect();
      mind?.stop();
      amr.destroy();
      mounted.delete(host);
      host.removeAttribute('aria-keyshortcuts');
      appear();
      if (open) { host.style.visibility = host.style.pointerEvents = ''; host.removeAttribute('aria-hidden'); }
    }
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      const inside = entries.at(-1).isIntersecting;
      if (inside !== visible) { visible = inside; reset(); }
    });

    const KEYS = { ArrowLeft: [-96, 0], ArrowRight: [96, 0], ArrowUp: [0, -96], ArrowDown: [0, 96], Home: [] };
    host.addEventListener('keydown', event => {
      if (!event.shiftKey || quiet() || !live()) return;
      if (KEYS[event.key] && !event.ctrlKey && !event.metaKey && !event.altKey && mind?.step(...KEYS[event.key])) return event.preventDefault();
      if (event.key !== 'Enter') return;
      event.preventDefault();
      if (event.repeat || hold) return;
      clearTimeout(timers.greet);
      call();
      times = lastZone === 'label' && now() - lastRelease < 9000 ? times + 1 : 0;
      lastZone = 'label';
      lastRelease = now();
      appear();
      amr.play(TOUCHES.label[times % TOUCHES.label.length], 1);
    }, { signal: abort.signal });
    host.addEventListener('pointerdown', onDown, opts);
    host.addEventListener('click', e => {
      if (e.detail && now() < releaseUntil) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, { capture: true, signal: abort.signal });
    // A finger that holds him or carries him doesn't move the page.
    host.addEventListener('touchmove', e => { if (hold && (hold.active || hold.carried) && e.cancelable) e.preventDefault(); }, { passive: false, signal: abort.signal });
    host.addEventListener('contextmenu', e => { if (hold) e.preventDefault(); }, { signal: abort.signal });
    host.addEventListener('pointerenter', onHover, opts);
    host.addEventListener('pointerleave', () => clearTimeout(timers.hover), opts);
    host.addEventListener('focus', () => { if (host.matches(':focus-visible')) mind?.answer(['hello']); }, opts);
    window.addEventListener('scroll', () => {
      lastScroll = now();
      sensors?.settle();
      clearTimeout(timers.hover);
      if (hold && !hold.carried) endHold(true);
    }, opts);
    window.addEventListener('online', wake, opts);
    document.addEventListener('visibilitychange', reset, opts);
    window.addEventListener('amr:tilt', syncMotion, opts);
    reduced.addEventListener?.('change', reset, opts);
    for (const type of ['amr:data-mode', 'amr:still']) window.addEventListener(type, reset, opts);

    const controller = { react, setOpen, interest: () => mind?.interest() || '', enableMotion, disableMotion, motionStatus, markOffered, destroy };
    mounted.set(host, controller);
    announceMotion();
    if (observer) observer.observe(host);
    else { visible = true; reset(); }
    return controller;
  }
  window.AmrSprite = Object.freeze({ mount, portrait, replyPose, loadParts, keepStill, TOUCHES, get still() { return still(); } });
})();
