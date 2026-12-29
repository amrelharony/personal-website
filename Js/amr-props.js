/* What Amr does with the buttons, cards and fields of the page.
 *
 * From sheet 416 on he was drawn with a thing in his hands or under his feet, and the thing is not in the picture: it is on the page. The
 * file beside the pictures says where it is and how it moves with every drawing, see things() in Js/amr-parts.js. So when he presses a
 * button with both hands, the button of the page goes down under them.
 *
 * Js/amr-mind.js asks here for a place: where he has to stand for it, and how large he is there. Then he hops to it, and the button, the
 * card or the field moves with him. Where there is no room beside it, or where the page has no such thing, he brings his own, see
 * LOOKS, or he does something else.
 *
 * The page itself is never changed. Only translate, rotate and scale are set on the thing for as long as he holds it, and it
 * springs back when he lets go. Under the pointer it moves only a little, and never away from it, so that nobody clicks beside it.
 *
 *   const props = AmrProps.watch(host, amr, { spot, room, ahead })
 *   props.stage(chain, thing)      where he would do this: { el, x, y, size, fixed }: his place at a thing of the page. { own: true } when he
 *                                  brings the thing himself or needs none, null when nothing of the page belongs to it, and false when
 *                                  that isn't possible now
 *   props.show(name, el)           this movement begins, at this thing of the page
 *   props.clear()                  he lets go of everything
 *   props.stand()                  where he is: the middle of his feet on the screen
 *   props.waits(thing)             what he could do there while the visitor thinks about it, and with props.press(thing, words)
 *                                  what he does when it is pressed */
(() => {
  'use strict';
  if (window.AmrProps) return;
  const AXIS = 513, FLOOR = 1406, TALL = 1446, SOLES = (FLOOR + 12) / TALL;          // the numbers of VIEW in Js/amr-parts.js
  const clamp = (x, low, high) => Math.min(high, Math.max(low, x)), mix = (a, b, t) => a + (b - a) * t;

  // What he brings himself, and how it looks. A thing that goes on and on, like a wide button, is as long as said in LONG.
  const LOOKS = {
    'catches-the-button': 'icon', 'serves-the-button': 'icon', 'carries-the-button-left': 'icon', 'carries-the-button-right': 'icon', 'pulls-it-with-a-magnet': 'icon', 'claps-the-slate': 'icon', 'cracks-the-safe': 'icon', 'looks-under-the-button': 'icon',
    'checks-his-switches': 'dot', 'spins-the-little-globe': 'globe', 'draws-the-underline-right': 'line', 'draws-the-underline-left': 'line', 'gives-the-arrow-a-leg-up': 'arrow', 'takes-the-lift-up': 'plate', 'tears-off-a-copy': 'sheet', 'rolls-up-the-line': 'line',
    'tears-off-the-calendar': 'chip', 'ticks-off-the-rows': 'row', 'tips-the-row-over': 'spine', 'hangs-a-note-on-the-line': 'note', 'opens-the-book-like-a-door': 'cover', 'rides-the-turntable': 'plate', 'unfolds-the-long-strip': 'sheet', 'puts-in-the-last-piece': 'gap',
    'this-much-between-his-hands': 'bar', 'this-high': 'bar', 'pumps-the-bar-up': 'bar', 'tows-the-bar-to-the-right': 'bar', 'measures-what-is-left': 'line', 'spins-the-ring': 'ring', 'lifts-the-lid': 'box', 'opens-the-curtain': 'curtain', 'draws-the-page-across': 'sheet',
    'pulls-the-blind-down': 'blind', 'the-blind-flies-up': 'blind', 'hauls-the-strip-to-the-left': 'strip', 'hauls-the-strip-to-the-right': 'strip', 'pulls-up-the-catch': 'icon', 'folds-it-up-small': 'sheet', 'catches-your-question': 'bubble', 'brings-the-next-question': 'bubble', 'serves-you-the-link': 'bubble', 'follows-the-line-with-his-finger': 'line',
    'sorts-into-two-piles': 'pile', 'holds-the-notice': 'sheet', 'sends-the-notice-off': 'sheet', 'pulls-in-the-card-from-the-right': 'sheet', 'pulls-in-the-card-from-the-left': 'sheet', 'the-slider-hits-the-end': '',
  };
  const LONG = { button: 560, bar: 560, card: 640, sheet: 560, strip: 1300, line: 900, curtain: 480, blind: 760, bubble: 460, pile: 420, row: 420 }, HIGH = { sheet: 760, curtain: 1500, blind: 1500, strip: 300 };
  // Here the page has nothing to do with it: the thing is in the picture already, or it is the floor.
  const BARE = new Set(['conducts-the-wave', 'steers-the-ring', 'steers-the-game', 'nearly-falls-off-the-line', 'puts-up-a-flag', 'takes-a-book-from-the-shelf', 'cuts-the-ribbon', 'wipes-it-clean', 'no-connection', 'connected-again', 'turns-the-map-round', 'lifts-the-cup',
    'counts-the-visitors', 'hands-you-the-menu', 'walks-the-underline-left', 'walks-the-underline-right', 'makes-room-to-the-right', 'makes-room-to-the-left', 'steps-back-to-see-it-all', 'tidies-his-name-sign', 'jumps-down-with-the-arrow']);
  // What belongs to him and moves with him, although it is on the page.
  const HIS = { 'tidies-his-name-sign': '.amr-caption' };
  // Some things move by themselves, or would do it too wildly: how much of it the page takes over. Without a number it is all of it.
  const MUCH = { 'turns-the-big-card': 0, 'scans-the-code': 0, 'spins-the-globe': 0, 'rides-the-slider': 0, 'the-slider-hits-the-end': 0, 'keeps-his-balance-on-the-card': .16, 'lifted-by-the-card': .8, 'opens-the-book-like-a-door': .7, 'plays-the-field-like-a-piano': 1, 'pulls-the-drawer-open': .8 };
  // The drawing in which the thing is where the page has it. In all others it is the first one.
  const RESTS = { 'springs-back-up': 7, 'pulls-in-the-card-from-the-right': 7, 'pulls-in-the-card-from-the-left': 7, 'holds-the-notice': 7, 'pushes-the-drawer-shut': 7, 'pulls-it-with-a-magnet': 6, 'unfolds-the-long-strip': 7 };
  // With a card or a picture of the page he needs this one, seen from what the visitor has pressed or points at.
  const CARD = 'a.lk,article,figure,.agile-volume,.cert-card,.session-photo,.pf,li,details,[class*=card],section > div', PHOTO = 'img,picture,canvas,video,.pf';
  const FINDS = {
    notice: () => document.querySelector('.trophy-toast.show'),
    card: thing => { for (let el = thing.closest(CARD); el; el = el.parentElement?.closest(CARD)) if (large(el)) return el; return null; },
    photo: thing => [thing.matches(PHOTO) ? thing : null, ...(thing.closest(CARD) || thing).querySelectorAll(PHOTO)].find(el => el && large(el)),
    text: thing => { for (let el = thing.previousElementSibling || thing.parentElement; el && el !== document.body; el = el.parentElement) { const { width, height } = el.getBoundingClientRect(); if (width > 180 && height > 60 && height < 400 && el.textContent.trim().length > 80) return el; } return null; },
    cover: thing => [...(thing.closest(CARD) || thing.parentElement).querySelectorAll('img')].find(({ width }) => width > 60 && width < 150),        // he can open a book, but not a poster
  };
  const THINGS = { notice: 'notice', card: 'card', photo: 'photo', text: 'text', cover: 'cover', globe: 'photo' };
  const large = el => { const { width, height } = el.getBoundingClientRect(); return width >= 100 && height >= 110 && width < innerWidth * .8; };

  // These are done with what the page has, if it has it. For all others in LOOKS he always brings his own, because nothing of the page
  // flies to him, grows or falls over. ONLY: never without the page.
  const REAL = new Set(['pulls-in-the-card-from-the-right', 'pulls-in-the-card-from-the-left', 'opens-the-book-like-a-door', 'holds-the-notice', 'sends-the-notice-off', 'looks-under-the-button', 'cracks-the-safe', 'pulls-it-with-a-magnet', 'claps-the-slate', 'sorts-into-two-piles']);
  const ONLY = new Set(['pulls-up-the-catch', 'the-slider-hits-the-end']);
  // A link in the middle of a text: his finger goes there, at the height at which he has the most room.
  const FINGERS = [5, 4, 6, 3, 7, 2, 1, 8].flatMap(n => [`finger-on-it-right-${n}*`, `finger-on-it-left-${n}*`]);

  // What he does at a button while the visitor thinks about it. It goes on until the pointer leaves it.
  const WAITS = [
    [el => el.disabled || el.getAttribute('aria-disabled') === 'true', ['this-one-is-still-locked']],
    [el => el.matches('.ae-theme,[class*=theme]'), ['paints-the-button*']],
    [el => el.matches('input[type=range]'), []],
    [el => el.matches('input,textarea'), ['finds-the-empty-field']],
    [el => el.matches('select'), ['sifts-the-list*']],
    [el => el.matches('summary,[aria-expanded]'), ['leans-on-it-like-a-counter*', 'polishes-the-button*']],
    [(el, r) => el.matches('a') && r.height < 44 && getComputedStyle(el).display === 'inline', FINGERS],
    [(el, r) => r.width > 100 && r.height > 110, ['looks-at-the-picture*', 'opens-the-book-like-a-door', 'frames-it-with-his-fingers', 'keeps-his-balance-on-the-card', 'hangs-a-note-on-the-line', 'bobs-on-the-button*2', 'perches-on-the-button', 'leans-on-it-like-a-counter*']],
    [(el, r) => r.width < 60 && r.height < 60, ['looks-under-the-button', 'pulls-it-with-a-magnet', 'polishes-the-button*']],
    [(el, r) => sameRow(el, r), ['sifts-the-list*', 'plays-the-chips-with-his-feet*', 'leans-on-it-like-a-counter*', 'polishes-the-button*']],
    [() => true, ['leans-on-it-like-a-counter*', 'polishes-the-button*', 'blows-the-dust-off', 'bobs-on-the-button*', 'perches-on-the-button']],
  ];
  // What he does when it is pressed: for what the words on it say, and for all others.
  const PRESS = [
    [/\b(?:download|epub|txt|pdf)\b|تحميل|تنزيل/i, ['winds-the-crank*2']],
    [/\bprint\b|طباعة/i, ['pulls-the-paper-out']],
    [/\bcopy\b|نسخ/i, ['tears-off-a-copy']],
    [/\b(?:amazon|buy|order|kindle)\b/i, ['wraps-the-parcel']],
    [/\b(?:send|submit|draft|build)\b|إنشاء/i, ['puts-his-stamp-on-it', 'turns-the-hourglass']],
    [/↗/, ['off-with-his-suitcase', 'rings-for-service']],
    [/\b(?:play|video|youtube)\b|▶/i, ['claps-the-slate', 'presses-with-both-hands']],
    [/^\W{0,2}$/, ['catches-the-button', 'serves-the-button']],
    [/↓/, ['jumps-on-the-button', 'the-grand-finger-press']],
  ], PRESSES = ['presses-with-both-hands', 'rings-for-service', 'the-grand-finger-press', 'jumps-on-the-button', 'shuts-it-with-his-hip', 'presses-it-by-accident', 'picks-the-right-one'];
  // On his own he visits something of the page now and then.
  const VISITS = ['blows-the-dust-off', 'perches-on-the-button', 'polishes-the-button*2', 'looks-under-the-button', 'leans-on-it-like-a-counter*2', 'bobs-on-the-button*3', 'breathes-with-zen-mode*2', 'catches-the-button', 'serves-the-button', 'leapfrogs-to-the-right', 'leapfrogs-to-the-left'], LOOKS_AT = ['fishes-from-the-edge*2>pulls-up-the-catch', 'keeps-his-balance-on-the-card', 'lifted-by-the-card', 'looks-at-the-picture*2', 'frames-it-with-his-fingers', 'steps-back-to-see-it-all'];
  // Buttons that stand beside each other in one row, such as filters.
  function neighbor(el, r = el.getBoundingClientRect()) {
    const next = el.nextElementSibling, n = next?.matches('a,button') && next.getBoundingClientRect();
    return n && Math.abs(n.top - r.top) < 4 && Math.abs(n.height - r.height) < 6 && n.left - r.right < 26 && n.left >= r.right - 1 ? n : null;
  }
  const sameRow = (el, r) => el.matches('button,[role=button]') && !!(neighbor(el, r) || el.previousElementSibling?.matches('button') && neighbor(el.previousElementSibling));

  // ---------------------------------------------------------------- the things

  // Moves one thing of the page, and puts it back. box: where it was drawn, in the pixels of his pictures. was: he had it in his hands
  // before, so it goes on from there. points(home): where the pointer is, seen from its upper left corner, or null when it is not there.
  const CONTROLS = 'a[href],button,select,summary,input,textarea,[role=button]', SPRINGS = ['translate', 'rotate', 'scale'], STILL = [0, 0, 0, 1, 1, 0];
  function hold(el, { box: [left, top, right, bottom], pin }, much, rest, was, home, points) {
    const css = getComputedStyle(el), { width, height } = home, mine = was ? was.mine : el.style.transition, base = was ? was.base : css.transition || 'all 0s', [ox, oy] = css.transformOrigin.split(' ').map(Number.parseFloat);
    if (css.display === 'inline' || css.display === 'contents' || !width) return null;
    // Where the pin is on it: seen from the edge at which he stands, and from its lower edge.
    const px = unit => !pin ? width / 2 : left > AXIS || right - left < 1300 ? clamp((pin[0] - left) * unit, 0, width) : right < AXIS + 600 ? clamp(width - (right - pin[0]) * unit, 0, width) : width / 2;
    const py = pin ? clamp((pin[1] - top) / (bottom - top), 0, 1) * height : height, before = was?.now || STILL;
    el.style.transition = base + SPRINGS.map(name => `, ${name} 0s`).join('');
    // The part of it that the visitor points at: a card may have several buttons.
    let part = null, checked = 0, most = 1;
    function pointed() {
      const on = document.elementFromPoint(...points()), one = on && el.contains(on) && on.closest(CONTROLS);
      let x = 0, y = 0, up = one;
      for (; up && up !== el && el.contains(up); up = up.offsetParent) { x += up.offsetLeft; y += up.offsetTop; }
      return one && one !== el && up === el ? [x, y, x + one.offsetWidth, y + one.offsetHeight] : [0, 0, width, height];
    }
    // Is this place of it still under the pointer when it has moved like this?
    function stays([x, y], [dx, dy, turn, wide, high, door], [left, top, right, bottom], [pinX, pinY]) {
      const a = door ? 0 : turn * Math.PI / 180, qx = x - dx - pinX, qy = y - dy - pinY, across = wide * Math.cos(door * Math.PI / 180);
      const u = (qx * Math.cos(a) + qy * Math.sin(a)) / across + pinX, v = (qy * Math.cos(a) - qx * Math.sin(a)) / high + pinY;
      return u >= left + Math.min(3, x - left) && u <= right - Math.min(3, right - x) && v >= top + Math.min(3, y - top) && v <= bottom - Math.min(3, bottom - y);
    }
    return {
      el, mine, base, home, now: before,
      move(at, unit, share) {
        const time = performance.now(), place = points(home), reach = place ? 13 : 60, to = [clamp((at[0] - rest[0]) * unit * much, -reach, reach), clamp((at[1] - rest[1]) * unit * much, -reach, reach), (at[2] - rest[2]) * much * Math.min(1, 220 / width), 1 + clamp(at[3] / (rest[3] || 1) - 1, -.5, .2) * much, 1 + clamp(at[4] / (rest[4] || 1) - 1, -.5, .2) * much, (at[5] - rest[5]) * much];
        let now = to.map((v, i) => mix(before[i], v, share)), all = 1;
        if (!place) part = null;
        else {
          if (!part || time - checked > 90) { checked = time; part = pointed(); }
          const less = much => now.map((v, i) => mix(STILL[i], v, much)), pinned = [px(unit), py];
          if (!stays(place, now, part, pinned)) { let low = 0, high = 1; for (let i = 0; i < 7; i++) { all = (low + high) / 2; if (stays(place, less(all), part, pinned)) low = all; else high = all; } all = low; }
        }
        most = Math.min(all, most + .08);
        if (most < 1) now = now.map((v, i) => mix(STILL[i], v, most));
        this.now = now;
        const [dx, dy, turn, wide, high, door] = now, a = door ? 0 : turn * Math.PI / 180;
        const x = px(unit) - ox, y = py - oy, sx = x * wide * Math.cos(door * Math.PI / 180), sy = y * high;
        el.style.translate = `${(dx + x - sx * Math.cos(a) + sy * Math.sin(a)).toFixed(2)}px ${(dy + y - sx * Math.sin(a) - sy * Math.cos(a)).toFixed(2)}px`;
        el.style.rotate = door ? `y ${door.toFixed(1)}deg` : `${turn.toFixed(2)}deg`;
        el.style.scale = `${wide.toFixed(4)} ${high.toFixed(4)}`;
      },
      // It springs back, and then nothing is left of it.
      free(quickly) {
        el.style.transition = base + SPRINGS.map(name => `, ${name} .26s cubic-bezier(.3, 1.6, .5, 1)`).join('');
        for (const name of SPRINGS) el.style[name] = '';
        const over = () => { if (kept.get(el) !== over) return; kept.delete(el); el.style.transition = mine; if (!el.getAttribute('style')) el.removeAttribute('style'); };
        kept.set(el, over);
        if (quickly) over(); else setTimeout(over, 280);
      },
    };
  }
  const kept = new Map();

  // A thing of his own. It lies in his figure, so it goes where he goes. tag: what stands on it.
  function bring(figure, look, { box: [left, top, right, bottom], pin, round, line, front }, tag, span) {
    const el = document.createElement('i'), u = figure.offsetHeight / TALL, long = Math.min(LONG[look] || LONG.card, span), high = HIGH[look] || 1e4;
    if (right - left > 1000 || look === 'strip') { if (left > AXIS - 40) right = left + long; else if (right < AXIS + 40) left = right - long; else { const mid = look === 'curtain' ? AXIS : clamp(AXIS, left, right); left = mid - long; right = mid + long; } }
    if (bottom - top > high) top = bottom - high;
    if (line) { top -= 14; bottom += 14; }
    el.className = `amr-prop amr-prop-${look}${round ? ' amr-prop-round' : ''}`;
    el.setAttribute('aria-hidden', 'true');
    if (tag) { if (typeof tag === 'string') el.textContent = tag; else el.append(tag); }
    const [x, y] = pin || [(left + right) / 2, round || line ? (top + bottom) / 2 : bottom];
    el.style.cssText = `left:${(left + 90) * u}px;top:${(top + 12) * u}px;width:${(right - left) * u}px;height:${(bottom - top) * u}px;transform-origin:${(x - left) * u}px ${(y - top) * u}px;--u:${u}px;opacity:0`;
    if (front) figure.append(el); else figure.prepend(el);
    let shown = 0;
    return {
      own: true, el,
      move(at, unit, share, now) {
        el.style.translate = `${(at[0] * u).toFixed(2)}px ${(at[1] * u).toFixed(2)}px`;
        el.style.rotate = at[5] ? `y ${at[5].toFixed(1)}deg` : `${at[2].toFixed(1)}deg`;
        el.style.scale = `${at[3].toFixed(4)} ${at[4].toFixed(4)}`;
        shown = share * at[6];
        el.style.opacity = shown.toFixed(2);
      },
      free(quickly) {
        if (quickly || !el.animate || shown < .1) return el.remove();
        const way = el.animate({ opacity: [shown, 0] }, 160);
        way.onfinish = way.oncancel = () => el.remove();
      },
    };
  }

  function watch(host, amr, { left: LEFT = false } = {}) {
    const figure = host.querySelector('.amr-figure'), number = name => Number.parseFloat(host.style.getPropertyValue(name)) || 0;
    const across = () => document.documentElement.clientWidth, unitOf = () => host.offsetHeight / TALL;
    // Where he stands now, without what the page adds to his size.
    function stand() {
      const pinned = host.classList.contains('amr-pinned');
      return [host.offsetLeft + host.offsetWidth / 2 + number('--amr-shift') + (pinned ? number('--amr-page-x') - scrollX : 0), host.offsetTop + host.offsetHeight * SOLES + number('--amr-lift') + (pinned ? number('--amr-page-y') - scrollY : 0)];
    }
    // Where the pointer or the finger was seen last. In a thing of the page: from its upper left corner, and null beside it.
    let pointer = [-1, -1];
    const off = new AbortController();
    for (const type of ['pointermove', 'pointerdown']) window.addEventListener(type, ({ clientX, clientY }) => { pointer = [clientX, clientY]; }, { passive: true, capture: true, signal: off.signal });
    function points(home) {
      if (!home) return pointer;
      const x = pointer[0] - home.x + (home.fixed ? 0 : scrollX), y = pointer[1] - home.y + (home.fixed ? 0 : scrollY);
      return x >= 0 && y >= 0 && x <= home.width && y <= home.height ? [x, y] : null;
    }
    // What is in his hands now. thing: what it is about.
    let its = null;
    const partsOf = chain => chain.split('>').map(part => part.split('*')[0]);
    const filmOf = name => name.replace(/-[1-8]$|-back$/, match => match === '-back' ? '' : match);

    // Where a thing of the page is when he doesn't move it.
    function placeOf(el) {
      const one = its && Object.values(its.held).find(one => one?.home && one.el === el);
      if (!one) return el.getBoundingClientRect();
      const { x, y, width, height, fixed } = one.home;
      return new DOMRect(x - (fixed ? 0 : scrollX), y - (fixed ? 0 : scrollY), width, height);
    }
    function homeOf(el) {
      const { x, y, width, height } = el.getBoundingClientRect(), fixed = isFixed(el);
      return { x: x + (fixed ? 0 : scrollX), y: y + (fixed ? 0 : scrollY), width, height, fixed };
    }

    // ---- where he has to stand

    // Is the thing in a part of the page that stays where it is while everything else moves?
    function isFixed(el) {
      for (let on = el; on && on !== document.body; on = on.parentElement) { const { position } = getComputedStyle(on); if (position === 'fixed' || position === 'sticky') return true; }
      return false;
    }
    // Would he stand on other buttons there, or on words that somebody reads? Pictures and empty places are fine.
    function isFree(x, y, unit, el, most, thing = el) {
      let words = 0, points = 0;
      const range = document.createRange(), says = (top, px, py) => [...top.childNodes].some(node => node.nodeType === 3 && node.data.trim() && (range.selectNodeContents(node), [...range.getClientRects()].some(r => px > r.left - 2 && px < r.right + 2 && py > r.top - 2 && py < r.bottom + 2)));
      for (const v of [.06, .2, .34, .48, .62, .76, .9]) for (const w of [-200, -108, 0, 108, 200]) {
        const px = x + w * unit, py = y - (1 - v) * 1290 * unit, side = Math.abs(w) === 200;
        if (py < 0) return false;
        if (py > innerHeight - 2) continue;
        const top = document.elementsFromPoint(px, py).find(on => !host.contains(on));
        if (!side) points++;
        const control = top?.closest(CONTROLS + ',iframe,video');
        // His shoulder may be in front of the edge of another button, because clicks go through him there. He may not hide what it says.
        if (control && control !== thing && !control.contains(el) && (!side || says(top, px, py) || top.closest('svg,img,canvas,iframe,video,input,select'))) return false;
        if (side || !top || top === el || el.contains(top)) continue;
        if (says(top, px, py)) words++;
      }
      return words <= points * most;
    }
    // The middle of the upper edge of a slider's knob.
    function knob(field) {
      const { left, width, top, height } = field.getBoundingClientRect(), low = Number(field.min || 0), high = Number(field.max || 100), size = Math.min(18, height), rtl = getComputedStyle(field).direction === 'rtl';
      const share = clamp((field.valueAsNumber - low) / (high - low || 1), 0, 1);
      return [left + size / 2 + (width - size) * (rtl ? 1 - share : share), top + (height - size) / 2];
    }
    // near: the thing beside which he stands already.
    function placeAt(name, el, { box: [left, top, right, bottom], line }, near, most, thing) {
      if (el.getClientRects().length > 1) return null;                         // a link that goes on in the next line is in two places
      const r = placeOf(el), u = unitOf(), high = bottom - top, reach = window.AmrParts.room(name) || [200, 830], endless = right - left > 1500;
      if (r.width < 24 || r.height < 14 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return null;
      let size = 1, x, y;
      const on = top > FLOOR - 360 && endless && left < AXIS && right > AXIS;           // under his feet
      if (on) {
        const least = 300 * u;
        if (r.width < least * 1.3) return null;
        const [px] = stand();
        x = clamp(near ? px : clamp(px, r.left + r.width * .25, r.right - r.width * .25), r.left + least, r.right - least);
        y = r.top - (top - FLOOR) * u;
      } else {
        if (high > 380 && high < 700) {                     // a button or a field: he is as large as it needs him to be
          size = r.height / (high * u);
          if (size < .68 || size > 1.62) return null;
          size = clamp(size, .8, 1.36);
        }
        const s = u * size, small = !endless && right - left < 700;
        if (small && (r.width > 74 || r.width < 26)) return null;             // these are the small ones with only a sign on them
        x = small ? r.left + r.width / 2 - ((left + right) / 2 - AXIS) * s : left > AXIS - 300 ? r.left - (left - AXIS) * s : r.right + (AXIS - right) * s;
        if (high > 700) {                                 // a card: he stands at its foot, or as far down as the screen shows it
          y = Math.min(r.bottom - (bottom - FLOOR) * s, innerHeight - 26);
          if (y < r.top + 560 * s) return null;
        } else y = r.bottom - (bottom - FLOOR) * s + (line ? 0 : 0);
      }
      const s = u * size;
      if (x + (reach[0] - AXIS) * s < 2 || x + (reach[1] - AXIS) * s > across() - 2 || y > innerHeight - 4 || y - 1310 * s < 4) return null;
      const fixed = isFixed(el);
      if (!isFree(x, y, s, el, most, thing)) return null;
      return { el, x, y, size, fixed };
    }

    // ---- what he is asked for

    let last = null;                        // the last answer, because the same is asked twice in a row
    function stage(chain, thing, { near, most = .16 } = {}) {
      const part = partsOf(chain).find(name => window.AmrParts.things(filmOf(name)));
      if (!part) return null;
      const name = filmOf(part), one = Number(part.match(/-([1-8])$/)?.[1]) || 0;             // which of his eight still pictures it is
      const time = performance.now();
      if (last?.name === part && last.thing === thing && last.most === most && time - last.time < 60) return last.place;
      const place = find(name, thing, near, most, one);
      last = { name: part, thing, most, time, place };
      return place;
    }
    function find(name, thing, near, most, one) {
      if (BARE.has(name) || HIS[name]) return { own: true };
      const things = window.AmrParts.things(name), [kind, first] = Object.entries(things)[0], [dx, dy] = one && first.moves?.[one - 1] || [0, 0], main = one ? { ...first, box: first.box.map((v, i) => v + (i % 2 ? dy : dx)) } : first;
      if (thing instanceof Element && thing.isConnected && (!(name in LOOKS) || REAL.has(name) || ONLY.has(name))) {
        if (main.round && kind === 'knob') {
          if (!thing.matches('input[type=range]')) return false;
          const [x, y] = knob(thing), u = unitOf(), place = { el: thing, x, y: y + 2, size: 1, fixed: isFixed(thing) };
          return isFree(x, place.y - 3, u, thing, most) && x > 40 && x < across() - 40 ? place : false;
        }
        if (name === 'plays-the-chips-with-his-feet') {
          const n = neighbor(thing) || thing.previousElementSibling && neighbor(thing.previousElementSibling), r = (neighbor(thing) ? thing : thing.previousElementSibling)?.getBoundingClientRect();
          const place = n && r && placeAt(name, thing, { box: [AXIS - 1300, FLOOR, AXIS + 1300, FLOOR + 440] }, near, most, thing);
          if (place && n.width > 30 && r.width > 30) return { ...place, x: (r.right + n.left) / 2, y: r.top };
          return false;
        }
        const whole = thing.matches('a') && large(thing) && thing.closest('.book-cell') || thing;          // a book of the shelf moves with its frame
        const el = THINGS[kind] ? FINDS[THINGS[kind]](thing) : whole, place = el && placeAt(name, el, main, near, most, thing);
        if (place) return place;
      }
      if (!(name in LOOKS) || ONLY.has(name)) return false;
      // He brings it himself, if there is room for it where he is. For that he may go a little to the side.
      const [x] = stand(), u = unitOf(), [left, right] = reach(name), over = Math.max(0, x + (right - AXIS) * u - across() + 2), under = Math.max(0, 2 - x - (left - AXIS) * u);
      return over + under < 118 && !(over && under) ? { own: true } : false;
    }
    // How far to both sides he needs room, also for what he brings, in the pixels of his pictures. What goes on behind him to both sides may
    // end where the screen ends. An empty place, such as the one from which something comes flying, doesn't count.
    function reach(name) {
      let [left, right] = window.AmrParts.room(name) || [200, 830];
      if (LOOKS[name] && !HIS[name]) for (const { box: [from, , to], moves = [] } of Object.values(window.AmrParts.things(name) || {})) {
        const goes = moves.filter(move => move[6] > .5).map(([dx]) => dx), wide = to - from > 1000, long = Math.min(LONG[LOOKS[name]] || LONG.card, 560) * .8;
        if (wide && from < AXIS - 40 && to > AXIS + 40) continue;
        right = Math.max(right, wide ? from >= AXIS - 40 ? from + long : 0 : to + Math.max(0, ...goes));
        left = Math.min(left, wide ? to <= AXIS + 40 ? to - long : 1e3 : from + Math.min(0, ...goes));
      }
      return [left, right];
    }

    // The sign or the words of the thing that he brings with him.
    function tagOf(look, thing) {
      if (!(thing instanceof Element)) return look === 'icon' ? '?' : '';
      if (look === 'icon') {
        const sign = [...thing.querySelectorAll('svg')].find(svg => !svg.closest('[hidden]'));
        if (sign) { const copy = sign.cloneNode(true); copy.removeAttribute('id'); copy.removeAttribute('class'); return copy; }
        return [...thing.textContent.trim()].find(letter => /[↗↓→←★▶×+✦✓]|\p{Extended_Pictographic}/u.test(letter)) || [...thing.textContent.trim()][0]?.toUpperCase() || '★';
      }
      if (look === 'bubble') return figure.offsetHeight > 380 ? [...thing.childNodes].filter(node => !node.classList?.contains('amr-unseen')).map(node => node.textContent).join('').trim() : '';           // smaller than that nobody can read it
      if (look === 'chip') return (thing.selectedOptions?.[0]?.text || thing.textContent).match(/(?:19|20)\d\d|\d{2}/)?.[0] || '';
      return '';
    }
    let from = null;
    function show(name, el = null, thing = from) {
      const film = filmOf(name), things = window.AmrParts.things(film);
      if (its && its.film === film && its.at === el && its.thing === thing) return;
      const before = its;
      its = null;
      if (things && (el || film in LOOKS || HIS[film])) {
        const look = LOOKS[film], rest = its => its.moves?.[RESTS[film] ?? 0] || [0, 0, 0, 1, 1, 0, 1], [x] = stand(), u = unitOf();
        its = { film, at: el, thing, things, begun: false, held: {} };
        Object.entries(things).forEach(([kind, thingIs], i) => {
          const own = HIS[film] && host.querySelector(HIS[film]), room = thingIs.box[0] > AXIS - 40 ? (across() - x) / u - (thingIs.box[0] - AXIS) - 40 : 1e4;
          const real = own || !i && el;
          const was = real && Object.values(before?.held || {}).find(one => one?.el === real);
          if (real) kept.get(real)?.();                      // it still springs back from the last time
          its.held[kind] = real ? hold(real, thingIs, own ? .8 : MUCH[film] ?? 1, rest(thingIs), was, was ? was.home : homeOf(real), points) : look && bring(figure, look, thingIs, tagOf(look, thing), Math.max(180, room));
        });
      }
      release(before);
    }
    function release(old, quickly) {
      if (old) for (const one of Object.values(old.held)) if (one && !Object.values(its?.held || {}).some(now => now && now.el === one.el)) one.free(quickly);
    }
    // For every picture of him: the things go where his hands are.
    amr.touches(state => {
      if (!its) return;
      if (state?.of !== its.things) { if (its.begun) { const old = its; its = null; release(old); } return; }          // before it, or after it
      its.begun = true;
      const unit = unitOf() * (Number.parseFloat(host.style.getPropertyValue('--amr-size')) || 1), share = state.much;
      for (const [kind, one] of Object.entries(its.held)) if (one && state.things[kind]) one.move(state.things[kind], unit, share);
    });

    const rule = (list, thing, r = thing.getBoundingClientRect()) => list.find(([fits]) => fits(thing, r))?.[1] || [];
    return {
      stage, show, stand, knob, reach,
      inRow: thing => sameRow(thing, thing.getBoundingClientRect()),
      get film() { return its?.film || ''; },
      // What the thing that he brings with him looks like: like this one.
      about(thing) { from = thing instanceof Element ? thing : null; },
      clear(quickly) { const old = its; its = null; release(old, quickly); },
      waits: thing => rule(WAITS, thing),
      press(thing, words) { return thing.matches('a,button,summary,[role=button],input[type=submit]') ? [...PRESS.filter(([said]) => said.test(words)).flatMap(([, names]) => names), ...PRESSES] : []; },
      VISITS, LOOKS_AT,
      stop() { off.abort(); this.clear(true); for (const over of [...kept.values()]) over(); amr.touches(null); },
    };
  }

  window.AmrProps = Object.freeze({ watch, LOOKS, BARE, HIS, WAITS, PRESS, PRESSES, VISITS, LOOKS_AT, THINGS });
})();
