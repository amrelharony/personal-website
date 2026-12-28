/* What Amr notices on the page, and how he answers.
 *
 * Js/amr-sprite.js starts this as soon as he can move. He walks into the page, looks where the pointer is, points at the link it
 * rests on, and leans in when it comes close. The page moves him as if it were wind: he falls with it, ducks, lands and brakes, and
 * where it rushes past he takes an umbrella, balloons, a flying book or a jetpack. He catches what is downloaded, pushes and pulls
 * along when something is dragged, plays the part of whatever is chosen in the career, knows what every section is about, and rides
 * to the next page on his skateboard.
 *
 * He answers at once: he feels a press while the finger is still down, and points as soon as the pointer slows down on a link.
 * A longer wait below is there for a reason, and the reason stands beside it.
 *
 * His manners:
 *   What the visitor does comes first. A remark of his own never interrupts anything and never comes often, see the levels below.
 *   While somebody types he only types along, and he keeps still while something lies over him.
 *   He says nothing. He only moves.
 *   What he remembers stays on the device: the sections of this visit, the day of the last one, and what he has done already, so
 *   that the next visit doesn't begin with the same.
 *
 *   const mind = AmrMind.watch(host, amr, { free, load, lean, may })
 *                                        may(name): whether this is the time for it, such as coffee
 *   mind.welcome()                       he walks in and greets, or rides over from the page before and goes on with what this one is about
 *   mind.answer(['approve', 'nod'])      he does the one he has not done for the longest time. False if something keeps him from it
 *   mind.interest()                      the section the visitor cared for most: a name from TOPICS, or ''
 *   mind.carry(event)                    the visitor picks him up at this place, see Js/amr-sprite.js. False if that can't be now
 *   mind.follow(x, y)                    he is carried there, and with mind.drop() put down. There he stays for the rest of the visit
 *                                        On the edge of a card he sits down
 *   mind.step(-96, 0)                    with the keys: so far to the side and up or down. Without numbers he goes back to his corner
 *   mind.stop()
 *   AmrMind.toss(button, figure)         a sheet of paper flies from the button into his hand */
(() => {
  'use strict';
  if (window.AmrMind) return;

  // What goes before what. An answer replaces an older answer after a moment, and a page that rushes past goes before everything.
  const PASTIME = 1, REMARK = 2, POINT = 3, ANSWER = 4, FLIGHT = 5, CARRIED = 6;

  // The sections. at: where they are. stays: what he does when the visitor stays there. press: his answer to a press there that
  // says nothing more about itself. The names of the reactions are those of Assets/amr-natural/parts.json.
  const TOPICS = {
    me: { at: '.author-hero, #bio, #about', stays: ['me', 'hips', 'jacket'], press: ['boop', 'wink', 'joke', 'me'] },
    books: { at: '.book-shelf, #books, #the-bilingual-executive', stays: ['books', 'read', 'show'], press: ['read', 'books', 'thumbs', 'love', 'show'] },
    comics: { at: '#agile-at-work, #agile-volume-2', stays: ['sticky', 'joke', 'juggle'], press: ['sticky', 'guns', 'joke', 'idea'] },
    podcast: { at: '#podcast', stays: ['headphones', 'whistle', 'hum', 'dance'], press: ['headphones', 'dance', 'whistle', 'hum'] },
    talks: { at: '.tour, #sessions, #topics, #speaking', stays: ['microphone', 'ta-da', 'photo', 'lecture', 'clap'], press: ['clap', 'photo', 'impressed', 'microphone', 'lecture', 'snap'] },
    career: { at: '.career', stays: ['hips', 'proud', 'strong'], press: ['proud', 'hips', 'jacket'] },
    skills: { at: '#skillsTimeline', stays: ['type', 'strong', 'count'], press: ['idea', 'focus', 'type', 'count', 'strong'] },
    certificates: { at: '#certGrid', stays: ['medal', 'hips', 'cheer'], press: ['medal', 'impressed', 'proud', 'clap'] },
    praise: { at: '.tc-section', stays: ['shy', 'thanks'], press: ['thanks', 'wink', 'love', 'shy'] },
    writing: { at: '#linkedinFeed, .content-hub-tabs, #inlineArticleFeed', stays: ['mail', 'write', 'think'], press: ['write', 'read', 'mail'] },
    mentoring: { at: '#fintech-careers', stays: ['meet', 'folded', 'watch', 'listen'], press: ['watch', 'ask-me', 'listen', 'come', 'meet'] },
    review: { at: '#example, #review-time', stays: ['count', 'doubt', 'think'], press: ['count', 'focus', 'think'] },
    pilot: { at: '#pilot', stays: ['noted', 'idea'], press: ['noted', 'thumbs', 'approve'] },
    kit: { at: '#introductions, #resources', stays: ['after-you', 'sticky', 'noted'], press: ['noted', 'salute', 'sticky', 'approve'] },
  };
  // What a page is about where none of these sections is.
  const PAGES = { '/books': 'books', '/agile-at-work-vol-2': 'comics', '/speaking': 'talks', '/mentoring': 'mentoring', '/agentic-banking': 'review', '/speaker-kit': 'kit', '/ar': 'me' };

  // What a link or a button says, and what that means to him. The first line that fits counts, and an empty one is only a small sign.
  const MEANINGS = [
    [/\b(?:remove|unsave|unbookmark|close|hide|cancel)\b|إغلاق/i, []],
    [/\b(?:download|copy|print|pdf|epub|txt|jpg|png|bookmark|save)\b|تحميل|تنزيل|نسخ|طباعة|احفظ/i, ['catch']],
    [/^\W*(?:next|previous|prev|earlier|later)\b|السابق|التالي/i, []],
    [/\b(?:amazon|buy|order|kindle)\b/i, ['thanks', 'thumbs', 'celebrate', 'love']],
    [/\b(?:newsletters?|subscribe|e-?mail)\b|النشرة|اشترك/i, ['mail']],
    [/\b(?:call|contact|phone|whatsapp)\b|تواصل/i, ['call', 'mail']],
    [/\binvite\b|دعو/i, ['meet', 'salute', 'come']],
    [/\b(?:mentor(?:ed|ing)?|schedule|appointment|adplist)\b|إرشاد|موعد/i, ['watch', 'cuff', 'salute', 'meet', 'come']],
    [/\b(?:listen|spotify|podcast|episodes?|music|sound|audio)\b|بودكاست|سبوتيفاي|حلقات/i, ['headphones', 'whistle', 'dance', 'hum']],
    [/\b(?:photos?|gallery|pictures?)\b|صور/i, ['photo', 'look']],
    [/\b(?:talks?|keynotes?|speaking|speaker|stage)\b|محاضر|متحدث/i, ['microphone', 'ta-da', 'clap']],
    [/\b(?:watch|youtube|video|see)\b|يوتيوب/i, ['look', 'clap']],
    [/\b(?:certificates?|certifications?|credentials?|badges?)\b|شهاد/i, ['medal', 'hips', 'proud']],
    [/\b(?:human review|agent (?:should )?stop)\b/i, ['stop', 'focus', 'think']],
    [/\b(?:recommendations?|testimonials?)\b/i, ['shy', 'thanks']],
    [/\b(?:search|find|filter|browse)\b|ابحث|تصف/i, ['search', 'find']],
    [/\b(?:calculat\w*|scenario|completion rate|review (?:time|capacity))\b|\d%|حاسب/i, ['count', 'focus', 'think']],
    [/\b3d\b/i, ['present', 'ta-da', 'after-you']],
    [/\b(?:toolkit|agile at work|boards?|templates?|checklist|retrospective)\b/i, ['sticky', 'noted']],
    [/\b(?:exercise|prepare|prompt|decision|reset)\b|تمرين/i, ['noted', 'idea']],
    [/\b(?:open|look inside|explore|preview|discover)\b|افتح|استكشف/i, ['present', 'ta-da', 'after-you']],
    [/\b(?:chapters?|e?books?|read|articles?|stor(?:y|ies)|guide|comics?|writing|thoughts)\b|كتاب|كتب|اقرأ|قصة/i, ['read', 'books', 'idea']],
    [/\b(?:linkedin|follow|share)\b|لينكدإن/i, ['love', 'guns', 'thanks']],
  ];
  const PLAIN = ['thumbs', 'wink', 'snap', 'guns', 'approve', 'salute', 'nod'];
  // The links that matter most. He points at them with both hands.
  const WANTED = /\b(?:amazon|buy|order|invite|mentoring session)\b|دعو/i;
  // In the career he plays the part of what is chosen. The names are those of Js/career-objects-3d.js.
  const ROLES = {
    hourglass: ['watch'], lectern: ['lecture'], book1: ['read'], book2: ['books'], podcast: ['headphones'], database: ['search'], star: ['wow', 'impressed'],
    board: ['sticky'], medals: ['clap'], microphone: ['microphone'], cap: ['celebrate'], bars: ['small', 'impressed'], bubbles: ['listen'], trophy: ['cheer', 'ta-da'],
    certificate: ['medal'], coins: ['snap'], rocket: ['rocket', 'jump'], briefcase: ['jacket'], scales: ['balance', 'doubt'], shop: ['present'], shield: ['strong', 'hips'],
    bank: ['after-you', 'ta-da'], globe: ['fly', 'look-far'],
  };
  // What he does when something that lay over him is gone.
  const AFTER = { '.cert-viewer': ['medal', 'clap'], '#session-viewer': ['photo', 'clap', 'cuff'], '#gameOverlay': ['cheer', 'thumbs'], '#guestbookOverlay': ['thanks'], '#gameCaseOverlay': ['hips', 'proud'], '#shareOverlay': ['love'], '#globeOverlay': ['wow', 'cheer'], '#tradesOverlay': ['wow', 'thumbs'] };
  // How the page carries him at a normal speed, when it is fast and when it is very fast: on the way down, and on the way up.
  const FLIGHTS = [[['fall'], ['duck']], [['glide', 'fly'], ['soar', 'rocket']], [['run'], ['run-back']]];
  const FLIES = new Set(['fly', 'rocket']), LANDS = new Set(['land', 'brake', 'touchdown', 'set-down']), HELPS = new Set(['push', 'pull']);
  // How he turns to the side where the visitor is: a little at first, and after a while with his whole body.
  const TURNED = { left: ['turned-left'], right: ['turned-right'] }, ASIDE = { left: ['aside-left'], right: ['aside-right'] }, SIDEWAYS = new Set([TURNED, ASIDE].flatMap(Object.values).flat());

  const CONTROL = 'a[href],button,select,summary,input,textarea,[role=button]', SCENE = 'canvas,input[type=range]';
  const TEXT = 'input:not([type=range],[type=checkbox],[type=radio],[type=button],[type=submit]),textarea,[contenteditable=true]';
  const SEARCH = 'input[type=search],input.lb-search-bar,input.blog-search';
  const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
  const meaning = words => MEANINGS.find(([said]) => said.test(words))?.[1];
  const wordsOf = thing => [thing.matches('[data-turn]') && 'next', thing.getAttribute('aria-label') || thing.textContent, thing.title, thing.hasAttribute('download') && 'download',
    thing.matches('[href^="tel:"],[href^="mailto:"]') && 'contact'].filter(Boolean).join(' ');
  const middle = r => [r.left + r.width / 2, r.top + r.height / 2];
  const recall = (store, key, start) => { try { return { ...start, ...JSON.parse(window[store].getItem(key)) }; } catch { return start; } };
  const keep = (store, key, value) => { try { window[store].setItem(key, JSON.stringify(value)); } catch {} };

  // A sheet of paper flies from there into the hand of this figure, and gets as large as the one he holds then.
  // For the chat, parent is the window it lies in.
  function toss(from, figure, parent = document.body) {
    const sheet = document.createElement('i');
    if (!sheet.animate || !figure) return;
    const [x, y] = middle(from.getBoundingClientRect()), r = figure.getBoundingClientRect();
    sheet.className = 'amr-gift';
    sheet.setAttribute('aria-hidden', 'true');
    parent.append(sheet);
    // Where it lies without any movement: inside of the chat that is not the corner of the screen.
    const at = sheet.getBoundingClientRect(), dx = r.left + r.width * .481 - x, dy = r.top + r.height * .544 - y, high = 70 + Math.abs(dx) * .12, size = r.width * .15 / at.width;
    const steps = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12, px = x - at.left + dx * t, py = y - at.top + dy * t * t - high * 4 * t * (1 - t);
      return { transform: `translate(${px.toFixed()}px, ${py.toFixed()}px) translate(-50%, -50%) rotate(${(t * 380 - 20).toFixed()}deg) scale(${(1.25 + (size - 1.25) * t).toFixed(2)})`, opacity: i === 12 ? 0 : 1 };
    });
    const way = sheet.animate(steps, { duration: 460 });
    way.onfinish = way.oncancel = () => sheet.remove();
  }

  function watch(host, amr, { free, load, lean, may = () => true }) {
    const off = new AbortController(), timers = {}, now = () => performance.now(), page = location.pathname.replace(/\.html$|\/$/g, '');
    const later = (name, ms, action) => { clearTimeout(timers[name]); timers[name] = setTimeout(action, ms); };
    const on = (target, types, action, capture = false) => { for (const type of types.split(' ')) target.addEventListener(type, action, { signal: off.signal, passive: true, capture }); };
    const box = () => host.getBoundingClientRect();
    // What he knows from the visits before, and this visit: the sections he has remarked on, how long the visitor stayed in each,
    // what he did last, where he stood on the page before and from which corner that counts, where the visitor has put him, and whether
    // he left it on his skateboard.
    const visitor = recall('localStorage', 'amr-visitor-v1', { day: '', played: [] });
    const visit = recall('sessionStorage', 'amr-visit-v1', { seen: [], liked: {}, played: visitor.played, at: 0, left: false, home: [0, 0], homeLeft: [0, 0], rides: false });
    const save = () => keep('sessionStorage', 'amr-visit-v1', visit);
    // For the next visit, once he has greeted this visitor.
    const remember = () => { if (visit.greeted) keep('localStorage', 'amr-visitor-v1', { day: visitor.day, played: visit.played }); };
    // On a page that is read from right to left his corner is on the left, where the lines end. INWARD: from there to the middle.
    const LEFT = document.documentElement.dir === 'rtl', HOME = 'home' + (LEFT ? 'Left' : ''), INWARD = LEFT ? 1 : -1;
    // He loads the pictures for these reactions, or whole sheets.
    const bring = names => window.AmrParts.bring(names);

    // ---------------------------------------------------------------- his manners

    // The livelier the visitor, the livelier he is. It fades within half a minute.
    let energy = 0, stirred = now();
    const lively = () => energy * Math.exp((stirred - now()) / 24000);
    function stir(much) {
      energy = Math.min(1, lively() + much);
      stirred = now();
    }

    // The top thing at the place where he stands, if it is not himself. Then nobody can see him.
    function cover() {
      const over = document.elementFromPoint(...middle(box()));
      return host.contains(over) ? null : over || document.body;
    }
    // Whoever has stopped for a few seconds only has the cursor there. field: the one it may be.
    let typedAt = -Infinity;
    const typing = field => now() - typedAt < 4000 && document.activeElement !== field && !!document.activeElement?.matches?.(TEXT);
    // Turned to the side he only stands there, so he has time for a remark.
    const isTurned = name => SIDEWAYS.has(name);

    let mine = null, quietSince = -Infinity, movedAt = -Infinity, held = false;
    // He stays in the main pose of what he does, for as long as he points or sleeps.
    const freeze = on => { if (on !== held) amr.hold(held = on); };
    // Plays one of these reactions, unless something more important is going on. field: where the visitor types, if it is about that.
    // from: the thing or the place that gives him something to catch.
    function act(level, names, field, from) {
      const time = now(), age = mine ? time - mine.at : Infinity, pause = level === REMARK ? 1500 - 1100 * lively() : ASIDE[side]?.includes(names[0]) ? 1200 : isTurned(names[0]) ? 7000 : 20000;
      if (sits && level <= POINT) return false;            // who sits there in peace only gets up for an answer
      if (level < POINT && (amr.playing && !(level === REMARK && isTurned(amr.playing)) || time - movedAt < 250 || time - pressedAt < 900 || time - quietSince < pause)) return false;
      // He points at the next thing when the best part of his last answer is over.
      const over = level === POINT && mine?.level === ANSWER && age > 480 && mine.name !== 'walk' && !HELPS.has(mine.name);
      if (amr.playing && !over && level < (mine?.level || FLIGHT)) return false;
      if (!free() || level < FLIGHT && typing(field) || cover()) return false;
      // One answer may be seen before the next one comes.
      if (level === mine?.level && age < 230) { later('next', 230 - age, () => act(level, names, field, from)); return true; }
      const name = pick(names);
      if (!name) return false;
      if (level > POINT) lower();
      start(level, name, field, from);
      return true;
    }
    // Resolves to true at the end, or to false if something else came first.
    function start(level, name, field, from) {
      if (name === 'catch' && from) see(...middle(from.getBoundingClientRect()));
      if (sits) getUp();
      host.classList.remove('amr-outside');
      freeze(level === POINT);
      clearTimeout(timers.next);
      const own = mine = { name, level, at: now() };
      visit.played = [...visit.played.filter(old => old !== name), name];
      save();
      // These go on until the visitor is done.
      const goesOn = level >= FLIGHT || HELPS.has(name) || name === 'sits' || name === 'type' && field;
      const played = amr.play(name, goesOn ? Infinity : 1).then(ended => {
        if (mine === own) mine = null;
        if (level < FLIGHT && !LANDS.has(name)) quietSince = now();
        if (ended && level < FLIGHT && FLIES.has(name)) start(REMARK, 'land');           // from a short flight of his own as well
        return ended;
      });
      if (name === 'catch' && from) toss(from, host.querySelector('.amr-figure'));
      return played;
    }
    // Ends what goes on until the visitor is done.
    function done(...names) {
      if (!names.includes(mine?.name)) return;
      mine = null;
      amr.rest();
    }
    // The one he has not done for the longest time. If its pictures are still on their way, the next one has to do.
    function pick(names) {
      const known = names.filter(name => may(name) && window.AmrParts?.has(name)).sort((a, b) => visit.played.indexOf(a) - visit.played.indexOf(b));
      const missing = known.filter(name => !window.AmrParts.ready(name));
      if (missing.length) bring(missing);
      return known.find(name => window.AmrParts.ready(name));
    }
    const answer = (names, field, from) => act(ANSWER, names, field, from);
    // The page says itself what has happened, which is more than the words on a button can tell.
    let toldAt = -Infinity;
    function told(names) {
      toldAt = now();
      stir(.15);
      return answer(names, document.activeElement);          // also while somebody types there, because it is about that
    }
    // One small movement for what happens again and again, such as page after page.
    let signedAt = -Infinity, signs = 0;
    function sign() {
      if (!free() || now() - signedAt < 110) return;
      signedAt = now();
      if (++signs % 2) amr.nudge('nod', .6);
      else amr.nudge('beat', 'left');
    }

    // ---------------------------------------------------------------- where he stands

    // How far he is from his corner, to the side and up, and where he belongs, all in pixels of the page.
    // home: where the visitor has put him. outside: how far his figure is from the button while he walks in or out.
    let at = Number.parseFloat(host.style.getPropertyValue('--amr-shift')) || 0, goal = at, home = visit[HOME], lift = home[1], outside = 0;
    visit.at = 0;
    const put = (x, name = '--amr-shift') => {
      if (name === '--amr-shift') at = x;
      else if (name === '--amr-lift') lift = x;
      else outside = x;
      host.style.setProperty(name, x.toFixed(1) + 'px');
    };
    // How far he can go without leaving the screen: [to the left, to the right, up]. He never stands lower than in his corner.
    function limits() {
      const { right, bottom } = getComputedStyle(host), across = Number.parseFloat(right), below = Number.parseFloat(bottom);
      return [Math.min(0, 8 - innerWidth + across + host.offsetWidth), Math.max(0, across - 8), Math.min(0, 24 - innerHeight + below + host.offsetHeight)];
    }
    // The same place on the screen as it is now. After the phone was turned there may be less of it.
    function fits([x, y], [left, right, top] = limits()) {
      return [clamp(x, left, right), clamp(y, top, 0)];
    }
    // Near his corner he goes all the way back to it.
    const settled = (x, y) => Math.hypot(x, y) < 44 ? [0, 0] : fits([x, y]).map(Math.round);
    // A few steps he walks, farther he runs, and for a long way he takes his skateboard.
    const gait = far => ({ runs: Math.abs(far) > 150, board: Math.abs(far) > 520 });
    // He walks there, and the button moves along with him. Where he can't walk, or when something else comes first, he hops.
    // name: what moves, if it is not the button. how: see amr.walk() in Js/amr-parts.js.
    async function go(to, { name, from = at, ...how } = gait(to - at)) {
      const far = to - from, side = far < 0 ? 'left' : 'right';
      if (!amr.walks(far) && !(how.board && window.AmrParts.ready('skate'))) { bring(['steps-' + side]); return hop(to, name); }
      if (sits) getUp();
      const own = mine = { name: 'walk', level: ANSWER, at: now() };
      if (!name) goal = to;
      host.classList.remove('amr-hops');
      const size = name ? 1 : box().width / host.offsetWidth;       // while the visitor reads on a phone he is smaller, and so are his steps
      if (how.runs) bring(['runs']);
      if (!name && far * INWARD > 0) bring([LEFT ? 'steps-left' : 'steps-right']);               // for the way back
      const arrived = await amr.walk(far / size, gone => put(from + gone * size, name), how);
      if (mine === own) mine = null;
      if (!arrived && (name || goal === to)) hop(name ? 0 : to, name);
      return arrived;
    }
    function hop(to, name) {
      if (trip) return false;
      const far = to - (name ? outside : at), side = far < 0 ? 'left' : 'right';
      const aside = Math.abs(far) > 12 && !amr.playing && window.AmrParts.ready('steps-' + side);       // he gathers himself first
      if (!name) goal = to;
      host.classList.add('amr-hops');
      host.classList.toggle('amr-gathers', aside);
      put(to, name);
      if (aside) amr.fly('hop-' + side, 0, 600); else amr.nudge('leap', 64);
      return true;
    }
    // When he left the page before on his skateboard, he comes in on it, or he walks in. Else he starts where he was on that page.
    async function arrive() {
      if (!host.classList.contains('amr-outside')) return makeRoom();
      const rolling = visit.rides;
      visit.rides = false;
      const r = box(), out = middle(r)[0] < innerWidth / 2 ? -r.right - r.width * .12 : innerWidth - r.left + r.width * .12;      // from the side he is nearer to
      await bring(rolling ? ['skate'] : [out > 0 ? 'steps-left' : 'steps-right', 'heads']);
      put(out, '--amr-walk');
      host.classList.remove('amr-outside');
      return go(0, { name: '--amr-walk', from: out, board: rolling, rolling });
    }
    // To another page of this site he rides along with the visitor, and only his name stays. Css/ask-amr.css lets him roll on until he
    // is out of the picture. Without his skateboard he walks there, together with his name.
    let leaving = 0;
    function stayHere() {               // it was no other page after all
      const far = leaving;
      leaving = 0;
      host.classList.remove('amr-rides');
      if (far) go(0, { name: '--amr-walk', from: -far, board: true });
      else makeRoom();
    }
    function leave(link, e) {
      if (!link.href || link.target && link.target !== '_self' || link.hasAttribute('download') || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return false;
      const to = new URL(link.href);
      if (to.origin !== location.origin || to.pathname === location.pathname || /\.(?!html)\w+$/.test(to.pathname) || !free() || trip || cover()) return false;
      const room = box().left - at + goal - 12;
      if (room < 96) return false;
      if (window.AmrParts.ready('skate')) {
        leaving = Math.min(420, room);
        host.classList.add('amr-rides');
        go(-leaving, { name: '--amr-walk', from: 0, board: true, leaving: true }).then(arrived => {
          if (!arrived) { leaving = 0; host.classList.remove('amr-rides'); }              // something else came first
        });
      } else go(goal - 96, {});
      later('room', 6000, stayHere);
      return true;
    }
    on(window, 'pagehide', () => { Object.assign(visit, { rides: !!leaving, at: Math.round(at), left: LEFT, [HOME]: home }); save(); remember(); });

    // Whether this part of him would lie over a button or a link if he stood there, and over how much of it.
    const area = r => Math.max(0, r.right - r.left) * Math.max(0, r.bottom - r.top);
    function hides(part, [x, y], much) {
      const r = part.getBoundingClientRect(), { width, height } = r, left = r.left + x - at, top = r.top + y - lift;
      const places = [.1, .5, .9].flatMap(u => [.08, .36, .64, .92].map(v => [left + width * u, top + height * v]));
      return places.some(place => {
        const el = document.elementsFromPoint(...place).find(el => !host.contains(el))?.closest(CONTROL), r = el?.getBoundingClientRect();
        return el && area({ left: Math.max(r.left, left), right: Math.min(r.right, left + width), top: Math.max(r.top, top), bottom: Math.min(r.bottom, top + height) }) > area(r) * much;
      });
    }
    function nameAt(place) {
      const name = host.querySelector('.amr-caption');
      if (name) host.classList.toggle('amr-nameless', hides(name, place, .06));
    }
    // He steps aside when he stands in front of a button or a link, and comes back when his place is free again. Where only his name
    // below him lies over one, the name goes.
    // Resolves to false if something else came first.
    async function makeRoom() {
      if (!free() || trip || sits || cover()) return;
      if (amr.playing === 'walk') return later('room', 250, makeRoom);
      const [x, y] = fits(home), { left, right } = box();
      const next = [0, 96, 192, ...x * INWARD > 96 ? [-96, -192] : []].map(far => x + far * INWARD)
        .find(to => (LEFT ? right - at + to < innerWidth - 12 : left - at + to > 12) && !hides(host, [to, y], .3)) ?? x;
      nameAt([next, y]);
      if (y !== lift) { host.classList.add('amr-hops'); put(y, '--amr-lift'); return hop(next); }
      if (next === goal && next === at) return;
      return amr.playing ? hop(next) : go(next);
    }

    // ---------------------------------------------------------------- the visitor carries him

    // He hangs from the pointer on a short spring, a little above the ground, and his body swings behind. When he is carried quickly he
    // kicks and waves, and when he is thrown he flies on in a bow. Where he comes down he stays, on this page and on the next ones, until
    // he is carried back to his corner.
    // trip: from: the pointer and his own place when it began. raised: how far above that he hangs, so that a finger doesn't hide him.
    // to: where he has to go. x, y: where he is, and vx, vy: how fast. fast and calm: since when. put: since when he falls to the
    // ground, and lands: whether he has begun to land. throws: how he flies after a throw, from where and for how long.
    const RAISED = 12;
    let trip = null;
    function carry({ clientX, clientY, pointerType }) {
      if (leaving || !amr.awake) return false;
      if (sits) { host.style.removeProperty('--amr-seat'); sits = null; }
      for (const timer of 'next land room stay title hover look cover back wobble sit'.split(' ')) clearTimeout(timers[timer]);
      const from = [clientX, clientY, trip ? trip.to[0] : at, trip ? trip.to[1] : lift], running = !!trip, raised = pointerType === 'touch' ? 44 : RAISED;
      trip = { from, raised, room: limits(), to: [from[2], from[3] - raised], x: at + outside, y: lift, vx: trip?.vx || 0, vy: trip?.vy || 0, time: now(), fast: 0, calm: 0, put: 0 };
      if (outside) put(0, '--amr-walk');
      goal = NaN;                       // a walk that ends now must not take him back
      flight = null;
      mine = null;
      amr.ride(0);
      amr.glanceAway();
      lean(0, 0);
      freeze(false);
      host.classList.remove('amr-hops', 'amr-gathers', 'amr-outside');
      host.classList.add('amr-carried');
      if (pointerType === 'touch') come(.5);
      bring(['lifted', 'whee-right', 'sits']);
      amr.fly();
      amr.swing(0);
      hangs('lifted', 'carried');
      if (!running) requestAnimationFrame(moves);
      return true;
    }
    // The first of these reactions that has all its pictures.
    function hangs(...names) {
      const name = names.find(window.AmrParts.ready);
      if (name && mine?.name !== name) start(CARRIED, name);
    }
    function follow(x, y) {
      if (!trip || trip.put) return;
      const [px, py, x0, y0] = trip.from;
      trip.to = fits([x0 + x - px, y0 + y - py - trip.raised], trip.room);
    }
    function drop() {
      if (!trip || trip.put) return;
      // Somebody who throws him sees him fly a good deal farther, the harder the farther.
      const speed = Math.hypot(trip.vx, trip.vy), thrown = speed > 700 && window.AmrParts.ready('whee') ? Math.min(.2, 420 / speed) : .09;
      home = settled(trip.x + trip.vx * thrown, trip.y + trip.vy * thrown + RAISED);
      trip.to = home;
      const far = Math.hypot(home[0] - trip.x, home[1] - trip.y);
      if (thrown > .09 && far > 90) {
        trip.throws = { x: trip.x, y: trip.y, ms: clamp(380 + far * .85, 460, 740), high: 26 + far * .16, name: 'fly-down' };
        amr.swing(0);
        const aside = home[0] - trip.x, right = aside > 40 && window.AmrParts.ready('whee-right');
        if (Math.abs(aside) > 40 && (right || aside < 0)) trip.throws.name = right ? 'fly-right' : 'fly-left';
        hangs(right ? 'whee-right' : 'whee');
      }
      goal = home[0];
      trip.put = trip.time = now();
      if (trip.raised > RAISED) come(0);            // the finger is gone, but a mouse is still there
    }
    function moves() {
      if (!trip) return;
      const time = now(), t = trip, past = clamp((time - t.time) / 1000, 0, .05), steps = Math.ceil(past / .006) || 1, dt = past / steps;
      t.time = time;
      if (t.throws) return flies(t, time);
      for (let i = 0; i < steps; i++) {
        t.vx += ((t.to[0] - t.x) * 1100 - 54 * t.vx) * dt;
        t.vy += ((t.to[1] - t.y) * 1100 - 54 * t.vy) * dt;
        t.x += t.vx * dt;
        t.y += t.vy * dt;
      }
      put(t.x);
      put(Math.min(0, t.y), '--amr-lift');
      const speed = Math.hypot(t.vx, t.vy), far = Math.hypot(t.to[0] - t.x, t.to[1] - t.y);
      if (!t.put) {
        amr.swing(clamp(t.vx / 1700, -.42, .42));
        t.fast = speed > 1000 ? t.fast || time : 0;
        t.calm = speed < 380 ? t.calm || time : 0;
        if (t.fast && time - t.fast > 70 && Math.abs(t.vy) > Math.abs(t.vx) * .6) hangs('whee', 'fall');          // to the side he swings
        else if (!mine || mine.name !== 'lifted' && t.calm && time - t.calm > 200) hangs('hangs', 'carried');
      } else {
        if (!t.lands && (far < 7 || time - t.put > 240)) lands('set-down');
        if (t.lands && far < .5 && speed < 12) return stood(t.to);
      }
      requestAnimationFrame(moves);
    }
    // In a bow to where he comes down. He gets slower on the way, and his pictures go with it.
    function flies(t, time) {
      const { x, y, ms, high, name } = t.throws, at = Math.min(1, (time - t.put) / ms), way = 1 - (1 - at) ** 1.5;
      put(x + (t.to[0] - x) * way);
      put(Math.min(0, y + (t.to[1] - y) * way - high * 4 * at * (1 - at)), '--amr-lift');
      amr.fly(name, at);
      if (at === 1) { lands('touchdown'); return stood(t.to); }
      requestAnimationFrame(moves);
    }
    function lands(name) {
      trip.lands = true;
      host.classList.remove('amr-carried');
      amr.fly();
      amr.swing();
      const how = [name, 'land'].find(window.AmrParts.ready);
      if (how) start(ANSWER, how);
      else { mine = null; amr.rest(); }
    }
    function stood([x, y]) {
      trip = null;
      put(x);
      put(y, '--amr-lift');
      goal = x;
      nameAt(home);
      visit[HOME] = home;
      save();
      later('sit', 60, sit);
    }
    function step(x = 0, y = 0) {
      if (trip || leaving || !free()) return false;
      if (sits) getUp();
      const [x0, y0] = fits(home), next = x || y ? fits([(Number.isFinite(goal) ? goal : x0) + x, y0 + y]).map(Math.round) : [0, 0];
      visit[HOME] = home = next;
      save();
      later('room', 900, () => nameAt(home));
      stir(.1);
      if (next[1] === lift) go(next[0]);
      else { host.classList.add('amr-hops'); put(next[1], '--amr-lift'); hop(next[0]); }
      return true;
    }

    // ---------------------------------------------------------------- he sits down

    // Where the visitor puts him just over the edge of a card or a picture, he sits down on it and swings his legs, until the page
    // moves or there is something to do. SEAT and SOLES: how far down they are in his picture.
    const SEAT = .675, SOLES = .981;
    let sits = null;                    // where he stands again when he gets up
    function sit() {
      const figure = host.querySelector('.amr-figure');
      if (trip || sits || leaving || !lift || !figure || !free() || cover() || !window.AmrParts.ready('sits')) return;
      if (amr.playing && !LANDS.has(amr.playing)) return later('sit', 500, sit);
      // Near the pointer he is larger. The places are those without that, and he will grow from his seat.
      const r = figure.getBoundingClientRect(), { bottom, width } = box(), [seat, soles] = [SEAT, SOLES].map(part => bottom - (bottom - r.top - r.height * part) * host.offsetWidth / width);
      const edge = document.elementsFromPoint(middle(r)[0], soles).filter(el => !host.contains(el) && !el.contains(host)).map(el => [el, el.getBoundingClientRect()])
        .find(([el, { top, width, height }]) => top > seat - 12 && top < soles + 4 && width > r.width * .8 && height > 24 && hasEdge(el))?.[1];
      const down = edge ? edge.top - seat : 0;
      if (!edge || lift + down > 0 || hides(host, [at, lift + down], .3)) return;
      start(REMARK, 'sits').then(() => { if (sits) getUp(); });
      sits = { lift };
      host.classList.remove('amr-gathers');
      host.classList.add('amr-hops');
      host.style.setProperty('--amr-seat', (host.offsetHeight - bottom + seat).toFixed(1) + 'px');
      put(lift + down, '--amr-lift');
    }
    // Can one see where it begins?
    function hasEdge(el) {
      if (/^(?:img|picture|video|canvas|iframe)$/i.test(el.tagName)) return true;
      const { backgroundColor, backgroundImage, borderTopWidth, boxShadow } = getComputedStyle(el);
      return backgroundImage !== 'none' || boxShadow !== 'none' || Number.parseFloat(borderTopWidth) > 0 || !/^transparent$|, 0\)$/.test(backgroundColor);
    }
    function getUp() {
      const { lift } = sits;
      sits = null;
      host.classList.add('amr-hops');
      host.style.removeProperty('--amr-seat');
      put(lift, '--amr-lift');
      later('sit', 3000, sit);
    }

    // ---------------------------------------------------------------- the page moves

    // He feels the page as wind. At a normal speed it blows him up a little on the way down, and presses him down on the way up. Where
    // it rushes past, something carries him, and when that goes on he runs. When the page stops he lands, or he has to brake, and after
    // a run he needs a rest. A page that slows down will stop soon, so he goes on with what he does for as long as he can.
    // flight: which one it is, how fast the page has to be for it (0, 1 or 2), and since when he does it and is off his feet.
    let y = scrollY, speed = 0, way = 0, began = 0, headed = 0, flight = null, nextFlight = 0, aloft = false;
    on(window, 'scroll', () => {
      const time = now(), gap = time - movedAt, step = (scrollY - y) / innerHeight;
      y = scrollY;
      movedAt = time;
      active();
      if (gap > 200 || step * way < 0) { began = time; way = 0; }
      if (gap > 200) speed = 0;
      else { const next = step / Math.max(gap, 4) * 1000; speed += (next - speed) * (1 - Math.exp(-gap / (Math.abs(next) > Math.abs(speed) ? 40 : 70))); }
      way += step;
      stir(Math.min(.04, Math.abs(step) * .1));
      if (sits) start(ANSWER, 'gets-up');
      if (!aloft) { aloft = true; bring(['wind', 'air', 'runs']); }
      if (!free()) return;
      clearTimeout(timers.hover);
      clearTimeout(timers.title);
      amr.ride(speed);
      if (gap > 200 || time - headed > 90) { headed = time; const [x] = middle(box()); see(x + (x < innerWidth / 2 ? 240 : -240), innerHeight + lift + (step < 0 ? -600 : 240)); }        // he looks the way the page goes
      if (Math.abs(speed) > .7 && Math.abs(way) > .2 && time - began > 60 && time > nextFlight) fly(Math.abs(speed), speed < 0, time);
      later('land', flight ? Math.max(230, (flight.fast ? 640 : 400) - (time - flight.off)) : 110, land);       // so long that it can be seen, and not between two turns of the wheel
    });
    function fly(fast, up, time) {
      const all = Math.abs(way) / (time - began) * 1000;          // a flick of the finger is only fast for a moment
      let next = flight?.fast === 2 && fast > 3 || fast > 4.5 && all > 4.2 && time - began > 450 ? 2 : fast > 2.4 ? 1 : 0;
      const same = flight?.up === up;
      if (same && next >= flight.fast) flight.slow = 0;
      else if (same && time - (flight.slow ||= time) < (flight.fast === 2 ? 450 : 1800)) next = flight.fast;
      if (same && next === flight.fast) return;
      const name = pick(FLIGHTS[next][+up]);
      nextFlight = time + 260;
      if (name && act(FLIGHT, [name])) flight = { name, up, fast: next, slow: 0, off: flight?.off ?? time, ran: flight?.ran || next === 2 };
    }
    function land() {
      const { name = '', off = now(), ran } = flight || {}, tired = ran || now() - off > 6000;
      amr.ride(0);
      flight = null;
      later('title', 150, glimpse);
      const settle = () => {
        later('stay', 200, stay);
        later('room', 130, async () => {
          const walked = await makeRoom();
          if (walked === false) return;
          if (walked) later('stay', 120, stay);
          const end = scrollY + innerHeight > document.documentElement.scrollHeight - 4;
          if (tired) answer(['phew']);
          else if (end && !visit.thanked && now() > 15000) visit.thanked = answer(['thanks']);
          else if (name && scrollY < 2) answer(['cheer', 'jump', 'ta-da']);
        });
      };
      // Whoever ducked only has to stand up again. Anything else may interrupt his landing.
      const how = name && name !== 'duck' && mine?.level === FLIGHT && pick([ran ? 'brake' : 'land']);
      if (how) start(REMARK, how).then(ended => { if (ended || !flight) settle(); });
      else { if (mine?.level === FLIGHT) done(mine.name); settle(); }
    }

    // ---------------------------------------------------------------- sections

    const topicOf = new Map(), inside = new Set();
    let topic = PAGES[page] || '', topicSince = now();
    const topicAt = thing => { for (let el = thing; el; el = el.parentElement) if (topicOf.has(el)) return topicOf.get(el); return PAGES[page] || ''; };
    const like = (name, much) => { if (name) visit.liked[name] = (visit.liked[name] || 0) + much; };
    // The section in the middle of the screen is the one the visitor looks at.
    const sections = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) if (isIntersecting) inside.add(target); else inside.delete(target);
      const next = topicOf.get([...inside].at(-1)) || PAGES[page] || '';
      if (next === topic) return;
      topic = next;
      topicSince = now();
      later('stay', 200, stay);
    }, { rootMargin: '-42% 0px -42% 0px' });
    for (const [name, { at }] of Object.entries(TOPICS)) for (const el of document.querySelectorAll(at)) { topicOf.set(el, name); sections?.observe(el); }
    let scene = null, presented = false;
    function stay() {
      // The first 3D scene that opens on the page while the visitor looks: he shows the way to it.
      const r = !presented && scene?.getBoundingClientRect();
      if (r && r.top < innerHeight * .6 && r.bottom > innerHeight * .4 && (presented = act(REMARK, ['present']))) return;
      if (!topic || visit.seen.includes(topic)) return;
      if (now() - topicSince < 180 || !act(REMARK, TOPICS[topic].stays)) { if (free()) later('stay', 220, stay); return; }       // as soon as he may
      visit.seen.push(topic);
      save();
    }
    // Where the page comes to rest he looks at the title of what is there now.
    function glimpse() {
      const r = [...inside].at(-1)?.querySelector('h1,h2,h3')?.getBoundingClientRect();
      if (r?.width && r.top > 0 && r.bottom < innerHeight && free()) see(...middle(r));
    }
    on(document, 'amr:scene', e => { scene = e.target; later('stay', 320, stay); });
    function interest() {
      const [name, much] = Object.entries(visit.liked).filter(([name]) => TOPICS[name]).sort((a, b) => b[1] - a[1])[0] || ['', 0];
      return much > 8 ? name : '';
    }

    // ---------------------------------------------------------------- the pointer

    let nextFar = 0, last = null, turned = 0, nextFright = 0, near = 0, was = { x: 0, y: 0, time: 0 }, swift = 0, nextClose = 0;
    // The pointer passes many links on its way. Where it slows down, it means one.
    const slows = () => swift < .4 || now() - was.time > 36;
    function look(px, py) {
      if (!free()) return;
      const [x] = middle(box());
      if (Math.abs(px - x) > innerWidth * .68 && now() > nextFar) {
        const far = act(PASTIME, ['look-far']);
        nextFar = now() + (far ? 60000 : 3000);
        if (far) return;
      }
      see(px, py);
    }
    function see(px, py) {
      amr.look(px, py);
      later('look', 1550, amr.glanceAway);
    }
    on(document, 'pointermove', e => {
      if (grip || e.pointerType === 'touch' || e.buttons) { active(); return drag(e); }
      const x = e.clientX, y = e.clientY, time = now(), over = e.target.closest?.(CONTROL + ',canvas');
      if (last?.x === x && last.y === y) return;            // the page moved, not the pointer
      swift += (Math.hypot(x - was.x, y - was.y) / Math.max(time - was.time, 4) - swift) * .5;
      was = { x, y, time };
      active();
      look(x, y);
      hover(host.contains(over) ? null : over, x, y);
      if (!free()) return;
      const r = box(), far = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
      come(over && over !== host ? 0 : clamp(1 - far / 110, 0, 1));
      beside(far > 0 && far < 70 && !over);
      stands(x < r.left - r.width ? 'left' : x > r.right + r.width ? 'right' : '');
      if (last) {
        const dx = x - last.x, dy = y - last.y, way = Math.hypot(dx, dy), ms = time - last.time;
        if (far < 40 && last.far > 90 && ms < 60 && way / ms > 3.5 && time > nextFright && answer(['startle'])) nextFright = time + 60000;
        // Following a pointer that goes round and round makes him dizzy.
        if (way < 5 && ms < 400) return;
        const course = Math.atan2(dy, dx), turn = last.course == null || ms > 400 ? 0 : Math.atan2(Math.sin(course - last.course), Math.cos(course - last.course));
        turned = ms > 400 || turn * turned < 0 && Math.abs(turn) > .6 ? 0 : turned + turn;
        if (Math.abs(turned) > 19 && answer(['dizzy'])) turned = 0;
        last = { x, y, far, time, course };
      } else last = { x, y, far, time };
    });
    // He comes closer when the pointer does, but never over the link it is on.
    function come(much) {
      if (Math.abs(much - near) < .05 && (much || !near)) return;
      if (!near !== !much) amr.enlarge(much ? 1.28 : 1);
      near = much;
      host.style.setProperty('--amr-near', near.toFixed(2));
    }
    // Who stays right beside him has his full attention.
    function beside(so) {
      if (!so) { clearTimeout(timers.close); timers.close = 0; }
      else if (!timers.close) later('close', 150, () => { if (now() > nextClose && answer(['lean-in'])) nextClose = now() + 25000; });
    }
    // On which side of him the visitor is, and since when. After a while there he turns to that side with his whole body, see tick().
    let side = '', sideSince = 0, nextTurn = 0, nextAside = 0;
    function stands(where) {
      if (where === side) return;
      side = where;
      sideSince = now();
      done(...SIDEWAYS);
      clearTimeout(timers.aside);
      if (where) later('aside', 1600, () => { if (now() > nextAside && act(PASTIME, ASIDE[where])) nextAside = now() + 15000; });
    }
    let nextBye = 0;
    on(document.documentElement, 'pointerleave', e => {
      hover(null);
      come(0);
      beside(false);
      stands('');
      if (e.pointerType === 'mouse' && e.clientY <= 0 && now() > nextBye && answer(['goodbye'])) nextBye = now() + 90000;
    });

    // Where the pointer slows down on a link he points at it, and his finger follows while it moves on. Then his arm has a short break.
    // He points at the same link again only after a while.
    let under = null, known = null, finger = false, nextPoint = 0;
    function hover(thing, x, y) {
      if (finger && x != null) amr.point(x, y);
      if (thing === under) return;
      under = thing;
      clearTimeout(timers.hover);
      if (finger && !thing) later('lower', 320, lower);
      else clearTimeout(timers.lower);
      if (thing?.href) bring(['skate']);
      if (thing && thing !== known) later('hover', 40, notice);
    }
    function notice() {
      if (!under) return;
      if (slows() && pointTo(was.x, was.y, under)) { known = under; later('known', 6000, () => { known = null; }); }
      else later('hover', slows() ? 110 : 30, notice);
    }
    // For what is at the very top or at the very bottom of the window he makes himself tall or small at first, but not every time.
    let nextStretch = 0;
    function pointTo(x, y, thing) {
      if (now() < nextPoint) return false;
      const r = box(), left = x < middle(r)[0], far = !left || now() < nextStretch ? '' : y < innerHeight * .16 ? 'tiptoe' : y > r.bottom - r.height * .2 ? 'look-low' : '';
      const best = far || left && thing && WANTED.test(wordsOf(thing)) && 'this-one', name = best && pick([best]) || (left ? 'there' : 'show');
      if (!act(POINT, [name])) return false;
      finger = true;
      amr.point(x, y);
      later('tired', 7000, lower);
      if (name === far) { nextStretch = now() + 20000; later('reach', 780, () => { if (finger && mine?.name === far) act(POINT, ['there']); }); }
      return true;
    }
    function lower() {
      if (!finger) return;
      finger = false;
      nextPoint = now() + 240;
      clearTimeout(timers.lower);
      clearTimeout(timers.tired);
      freeze(false);
      later('finger', 300, () => amr.point());
    }

    // When a scene or the knob of a slider is dragged he helps: he pushes to the left and pulls to the right, and he leans with it.
    // After many rounds he is dizzy.
    let grip = null, pulled = 0;
    on(document, 'pointerover', e => { if (e.target.closest?.(SCENE)) bring(['push', 'pull']); });
    // He feels every press at once. What it means to him comes with the click.
    on(document, 'pointerdown', e => {
      active();
      if (!e.isPrimary) return;
      if (e.target.closest?.(SCENE)) grip = { x: e.clientX, way: 0, course: 0, since: now() };
      if (free() && !host.contains(e.target) && e.target.closest?.(CONTROL + ',' + SCENE)) amr.nudge('dip', 1);
      if (e.target.matches?.('input[type=range]')) answer(['focus']);
    });
    function drag(e) {
      if (!grip || !e.isPrimary || !free()) return;
      const dx = e.clientX - grip.x, helps = HELPS.has(mine?.name);
      grip.x = e.clientX;
      grip.way += Math.abs(dx);
      grip.course = clamp(grip.course * .9 + dx, -80, 80);
      stir(Math.abs(dx) / 4000);
      see(e.clientX, e.clientY);
      const name = grip.course < 0 ? 'push' : 'pull';
      if (grip.way > 24 && Math.abs(grip.course) > 12 && mine?.name !== name && now() - grip.since > (helps ? 260 : 40) && act(ANSWER, [name])) grip.since = now();
      pull(dx / (helps ? 140 : 45));
    }
    function pull(much) {
      pulled = clamp(pulled * .85 + much, -1, 1);
      lean(pulled, 0);
      later('pull', 170, () => { pulled = 0; lean(0, 0); });
    }
    on(window, 'pointerup pointercancel', e => {
      if (!e.isPrimary) return;
      const way = grip?.way || 0;
      if (grip) { clearTimeout(timers.next); done(...HELPS); }
      grip = null;
      // Wait for a completed tap, so that a swipe never turns his head.
      if (e.type === 'pointerup' && !host.contains(e.target)) look(e.clientX, e.clientY);
      if (way > Math.max(1100, innerWidth * 1.6)) answer(['dizzy', 'phew']);
    });

    // ---------------------------------------------------------------- presses

    let pressed = null, pressedAt = -Infinity, again = 0, over = null, left = false, nextRush = 0, rush = [];
    on(document, 'click', e => {
      if (host.contains(e.target)) return;
      clearTimeout(timers.hover);
      later('cover', 90, uncover);
      const thing = e.target.closest?.(CONTROL), time = now();
      // Many clicks in a hurry are too loud for him.
      rush = [...rush.filter(at => time - at < 2200), time];
      if (rush.length > 5 && time > nextRush && answer(['ears'])) { nextRush = time + 25000; rush = []; return; }
      if (!thing) {
        if (e.detail > 3) answer(['ask-me', 'ask-you']);        // somebody looks for something that isn't there
        else if (free()) amr.nudge('notice', 1);
        return;
      }
      stir(.15);
      if (amr.playing && !mine) amr.rest();       // what a touch made him do is over when something else is pressed
      const about = topicAt(thing);
      like(about, 12);
      again = thing === pressed && time - pressedAt < 6000 ? again + 1 : 1;
      pressed = thing;
      pressedAt = time;
      left = thing.matches('a[target=_blank]');
      if (time - toldAt < 150 || thing.matches(TEXT + ',select,' + SCENE) || leave(thing, e)) return;
      if (again > 1) return again === 3 && answer(['wink', 'impressed']) || again === 5 && answer(['count']) || again === 10 && answer(['cheer', 'clap']) || sign();
      const names = meaning(wordsOf(thing)) || TOPICS[about]?.press || PLAIN;
      if (!names.length || !answer(names, undefined, thing)) sign();
    });
    // A viewer, a menu or a game was over him, and now it is gone.
    function uncover() {
      if (!free()) return;
      const top = cover();
      if (top) { over = top; return later('cover', 140, uncover); }
      const names = over && Object.entries(AFTER).find(([at]) => over.closest(at))?.[1];
      over = null;
      if (names) told(names);
    }
    on(document, 'keyup', () => later('cover', 90, uncover));
    on(document, 'contextmenu', e => { if (!host.contains(e.target)) answer(['doubt']); });

    // What the scenes and tools of the page tell him.
    let short = false;
    on(document, 'amr:career', e => { if (now() - activeAt < 1500) told(ROLES[e.detail] || TOPICS.career.press); });
    on(window, 'amr:book', e => told(e.detail > 2 ? ['love', 'clap', 'cheer'] : ['wink', 'approve', 'nod']));
    // The calculator has a new result with every digit, and he only judges the last one.
    on(document, 'amr:review', e => {
      const meant = now() - activeAt < 1500;
      toldAt = now();
      later('sum', 550, () => {
        const was = short;
        short = e.detail < 0;
        if (meant) told(short ? ['oops', 'hair', 'stop', 'doubt', 'no', 'hot'] : was ? ['phew'] : ['impressed', 'approve', 'thumbs', 'snap']);
      });
    });
    on(window, 'amr:theme', () => {
      toldAt = now();
      later('theme', 30, () => told(document.documentElement.dataset.amrTheme === 'dark' ? ['torch', 'light'] : ['shades', 'shade']));
    });
    on(window, 'amr:scene-open', () => told(['ta-da', 'present', 'wow']));
    // He is glad about a trophy while its message is there. That never interrupts him.
    let nextPrize = 0;
    on(window, 'amr:prize', () => {
      const gone = now() + 3600, prize = () => {
        if (now() < nextPrize || now() > gone) return;
        if (amr.playing) later('prize', 300, prize);
        else if (answer(['cheer', 'thumbs', 'clap'])) nextPrize = now() + 30000;
      };
      prize();
    });
    on(window, 'offline', () => told(['hair', 'oops', 'sorry']));
    on(window, 'online', () => told(['approve']));
    const sounds = new Set();
    on(document, 'play', e => { sounds.add(e.target); told(['headphones', 'dance', 'hum']); }, true);
    on(document, 'pause ended', e => sounds.delete(e.target), true);

    // ---------------------------------------------------------------- the keyboard

    on(window, 'keydown focus', active);
    on(document, 'focusin', e => {
      if (e.target === host || !e.target.matches?.(':focus-visible') || !e.target.closest(CONTROL)) return;
      const [x, y] = middle(e.target.getBoundingClientRect());
      look(x, y);
      if (e.target.matches(TEXT)) later('field', 40, () => {
        // Some fields are there for a moment only, and some come with a press that he has answered already.
        if (document.activeElement === e.target && (pressed === e.target || now() - pressedAt > 700)) answer(['listen'], e.target);
      });
      else later('hover', 90, () => { if (document.activeElement === e.target) pointTo(...middle(e.target.getBoundingClientRect()), e.target); });
    });
    // From the second letter on he types along, for as long as letters come, but not for more than a few seconds. In a search field he
    // takes his magnifying glass.
    let typist = 0, keys = 0, value = null;
    on(document, 'input focusin', e => { if (e.target.matches?.(TEXT)) typedAt = now(); }, true);
    on(document, 'input', e => {
      const field = e.target;
      stir(.03);
      if (field.type === 'range') {
        const share = field.valueAsNumber / ((field.max || 100) - (field.min || 0));
        if (value?.field === field) pull((share - value.share) * 5);
        value = { field, share };
        if (now() - toldAt > 150) sign();
        return;
      }
      if (!field.matches?.(TEXT) || !free()) return;
      see(...middle(field.getBoundingClientRect()));
      later('typed', 850, () => { typist = keys = 0; done('type'); });
      if (mine?.name === 'type') { amr.nudge('tap', 1); if (now() - typist > 9000) done('type'); return; }
      if (++keys > 1 && !typist && field === document.activeElement && now() - toldAt > 150 && answer([field.matches(SEARCH) ? 'search' : window.AmrParts.ready('type') ? 'type' : 'noted'], field)) typist = now();
    });
    on(document, 'change', e => { if (e.target.matches?.('select')) answer(['search', 'salute', 'approve']); });
    on(document, 'submit', e => later('submit', 80, () => answer(e.target.querySelector?.('[type=email]') ? ['mail'] : ['rubs', 'good-luck', 'salute'])));
    on(document, 'invalid', () => { if (now() - toldAt > 300) told(['oops', 'hair', 'doubt']); }, true);          // one event for every field with a mistake
    // What is copied flies to him as well.
    on(document, 'copy', () => {
      const words = document.getSelection(), from = words?.rangeCount && !words.isCollapsed && words.getRangeAt(0);
      if (from && now() - toldAt > 150) answer(['catch'], undefined, from);
    });
    let nextSelect = 0;
    on(document, 'selectionchange', () => {
      const words = document.getSelection();
      if (!words?.rangeCount || words.isCollapsed) return clearTimeout(timers.select);
      later('select', 220, () => {
        const r = words.rangeCount && !words.isCollapsed && words.getRangeAt(0).getBoundingClientRect();
        if (!r?.width || now() < nextSelect || typing()) return;
        nextSelect = now() + 15000;
        pointTo(...middle(r));
      });
    });

    // ---------------------------------------------------------------- time goes by

    let activeAt = now(), pastime = 0, nextAlong = now() + 45000, wide = innerWidth, nextWobble = 0, calledFor = false;
    function active() {
      const slept = mine?.name === 'doze', read = mine?.name === 'sit-read';
      activeAt = now();
      pastime = 0;
      if (!calledFor) {                 // somebody is here, so it is time for his other pictures
        calledFor = true;
        load();
        bring(['quick', 'looks', 'things', 'calm']);
        later('more', 1200, () => bring(['pose', 'skate']));
      }
      if (slept) answer(['caught']);
      else if (read) amr.rest();
    }
    // When nobody moves for a while, he finds something to do. When somebody reads for a while, he reads along.
    function tick() {
      later('tick', 5000, tick);
      if (document.hidden) return;
      const time = now(), still = (time - activeAt) / 1000, hour = new Date().getHours(), night = hour >= 21 || hour < 6;
      if (still < 60) like(topic, 5);
      if (!free()) return;
      if (sounds.size && act(REMARK, ['hum', 'dance'])) return;
      stay();
      if (side && still < 8 && time - sideSince > 8000 && time > nextTurn && act(PASTIME, TURNED[side])) nextTurn = time + 45000;
      if (time > nextAlong && still < 25 && time - pressedAt > 25000 && lively() < .6 && act(PASTIME, ['folded', 'behind', 'lean', 'joined', 'shh', 'read-along'])) nextAlong = time + 60000;
      const list = [[16, ['overhead', 'joined', 'behind', 'cuff']], [40, ['lean', 'folded']], [75, [night || hour >= 18 ? 'yawn' : 'stretch']], [120, [night ? 'doze' : hour < 11 && may('coffee') ? 'coffee' : 'sit-read']], [170, ['watch', 'cuff', 'whistle']], [210, ['juggle']], [270, [night ? 'sneeze' : 'doze']], [350, ['knock', 'ask-me']]];
      const [after, names] = list[pastime] || [Infinity];
      if (still < after || !act(PASTIME, names)) return;
      pastime++;
      if (mine.name === 'doze') { freeze(true); later('nap', 40000, () => freeze(false)); }
    }
    on(window, 'resize', () => {
      if (sits) start(ANSWER, 'gets-up');
      later('room', 180, makeRoom);
      if (Math.abs(innerWidth - wide) < 80) return;
      wide = innerWidth;
      if (now() < nextWobble || !matchMedia('(pointer: fine)').matches) return;
      nextWobble = now() + 20000;
      later('wobble', 70, () => answer(['balance']));
    });
    let hiddenAt = 0;
    on(document, 'visibilitychange', () => {
      if (document.hidden) { hiddenAt = now(); save(); remember(); return; }
      const away = now() - hiddenAt;
      activeAt = now();
      if (away > 5000) later('back', 90, () => answer(left ? ['welcome-back', 'ta-da', 'peekaboo', 'hello'] : ['peekaboo', 'ta-da', 'welcome-back']));
      left = false;
    });

    // Back on a page that the browser had kept: other pages have added to the memory since then.
    on(window, 'pageshow', e => {
      if (!e.persisted) return;
      Object.assign(visit, recall('sessionStorage', 'amr-visit-v1', visit), { at: 0, [HOME]: home, rides: false });
      later('room', 700, stayHere);
    });

    // The page already knows the public weather. No extra request is made.
    function weather() {
      const sky = window._weatherData, code = sky?.code;
      if (!Number.isFinite(code) || visit.sky) return;
      const snows = code >= 71 && code <= 77 || code === 85 || code === 86;
      const name = snows ? 'snow' : code >= 51 ? 'rain' : sky.temp < 12 ? 'cold' : sky.temp >= 30 && sky.isDay ? 'hot' : '';
      if (name && !(visit.sky = act(REMARK, [name]))) later('weather', 8000, weather);
    }

    // ---------------------------------------------------------------- the first moment on a page

    let tries = 0;
    async function welcome() {
      const date = new Date(), hour = date.getHours(), day = date.toDateString(), today = (date.getMonth() + 1) + '-' + date.getDate();
      const again = () => { if (++tries < 12) later('greet', 2500, welcome); };        // something still lies over him
      if (!free() || cover()) return again();
      if (await arrive() === false) return;             // the visitor was quicker, and he answers that
      if (visit.greeted) {
        // He goes on with what this page is about, or shows what time it is.
        const fresh = PAGES[page] && !visit.seen.includes(PAGES[page]);
        if (answer(fresh ? TOPICS[PAGES[page]].stays : hour < 6 || hour >= 21 ? ['yawn', 'nod', 'wink'] : hour < 10 ? ['coffee', 'salute', 'nod'] : ['salute', 'nod', 'wink']) && fresh) visit.seen.push(PAGES[page]);
        return;
      }
      visit.greeted = answer(visitor.day && visitor.day !== day ? ['welcome-back', 'ta-da', 'hello'] : ['hello']);
      if (!visit.greeted) return again();
      save();
      visitor.day = day;
      remember();
      const holiday = window._holidayEngine?.detect?.()?.name || '';
      const festive = /ramadan|eid/i.test(holiday) ? 'lantern' : ['1-1', '12-31'].includes(today) || /new-year|christmas/i.test(holiday) ? 'celebrate' : '';
      if (festive) later('festive', 5500, () => answer([festive]));
    }

    later('tick', 5000, tick);
    later('weather', 14000, weather);
    later('room', 5000, makeRoom);
    bring([LEFT ? 'steps-right' : 'steps-left', 'heads']);          // from his corner he can only go to one side
    return {
      welcome, answer, interest, carry, follow, drop, step,
      stop() {
        off.abort();
        if (trip?.put) stood(trip.to);
        trip = null;
        sections?.disconnect();
        for (const timer of Object.values(timers)) clearTimeout(timer);
        freeze(false);
        lean(0, 0);
        host.classList.remove('amr-outside', 'amr-hops', 'amr-gathers', 'amr-carried');
        for (const name of ['--amr-near', '--amr-walk', '--amr-seat']) host.style.removeProperty(name);
        put(home[0]);
        save();
        remember();
      },
    };
  }

  window.AmrMind = Object.freeze({ watch, toss, meaning, TOPICS, PAGES, MEANINGS, ROLES, AFTER, PLAIN, FLIGHTS, TURNED, ASIDE });
})();
