/* What Amr notices on the page, and how he answers.
 *
 * Js/amr-sprite.js starts this as soon as he can move. He walks into the page, looks where the pointer is, points at the link it
 * rests on, and comes closer when it comes near. When the page rushes past, he sails with it under an umbrella or on balloons. He
 * catches what is downloaded, pushes and pulls along when something is dragged, plays the part of whatever is chosen in the
 * career, knows what every section is about, and comes along to the next page.
 *
 * He answers at once: he feels a press while the finger is still down, and points as soon as the pointer slows down on a link.
 * A longer wait below is there for a reason, and the reason stands beside it.
 *
 * His manners:
 *   What the visitor does comes first. A remark of his own never interrupts anything and never comes often, see the levels below.
 *   While somebody types he only types along, and he keeps still while something lies over him.
 *   He says nothing. He only moves.
 *   What he remembers stays on the device: the sections of this visit, and the day of the last one.
 *
 *   const mind = AmrMind.watch(host, amr, { free, load, lean })
 *   mind.welcome()                       he walks in and greets, or comes over from the page before and goes on with what this one is about
 *   mind.answer(['approve', 'nod'])      he does the one he has not done for the longest time. False if something keeps him from it
 *   mind.interest()                      the section the visitor cared for most: a name from TOPICS, or ''
 *   mind.stop()
 *   AmrMind.toss(button, figure)         a sheet of paper flies from the button into his hand */
(() => {
  'use strict';
  if (window.AmrMind) return;

  // What goes before what. An answer replaces an older answer after a moment, and a page that rushes past goes before everything.
  const PASTIME = 1, REMARK = 2, POINT = 3, ANSWER = 4, FLIGHT = 5;

  // The sections. at: where they are. stays: what he does when the visitor stays there. press: his answer to a press there that
  // says nothing more about itself. The names of the reactions are those of Assets/amr-natural/parts.json.
  const TOPICS = {
    me: { at: '.author-hero, #bio, #about', stays: ['me', 'jacket'], press: ['boop', 'joke', 'me'] },
    books: { at: '.book-shelf, #books, #the-bilingual-executive', stays: ['books', 'read', 'show'], press: ['read', 'books', 'love', 'show'] },
    comics: { at: '#agile-at-work', stays: ['sticky', 'joke', 'juggle'], press: ['sticky', 'joke', 'idea'] },
    podcast: { at: '#podcast', stays: ['headphones', 'hum', 'dance'], press: ['headphones', 'dance', 'hum'] },
    talks: { at: '.tour, #sessions, #topics, #speaking', stays: ['microphone', 'photo', 'lecture', 'clap'], press: ['clap', 'photo', 'microphone', 'lecture', 'snap'] },
    career: { at: '.career', stays: ['proud', 'strong'], press: ['proud', 'jacket'] },
    skills: { at: '#skillsTimeline', stays: ['type', 'strong', 'count'], press: ['idea', 'type', 'count', 'strong'] },
    certificates: { at: '#certGrid', stays: ['medal', 'proud', 'cheer'], press: ['medal', 'proud', 'clap'] },
    praise: { at: '.tc-section', stays: ['shy', 'thanks'], press: ['thanks', 'love', 'shy'] },
    writing: { at: '#linkedinFeed, .content-hub-tabs, #inlineArticleFeed', stays: ['mail', 'write', 'think'], press: ['write', 'read', 'mail'] },
    mentoring: { at: '#fintech-careers', stays: ['meet', 'watch', 'listen'], press: ['watch', 'listen', 'come', 'meet'] },
    review: { at: '#example, #review-time', stays: ['count', 'think'], press: ['count', 'think'] },
    pilot: { at: '#pilot', stays: ['noted', 'idea'], press: ['noted', 'approve'] },
    kit: { at: '#introductions, #resources', stays: ['after-you', 'sticky', 'noted'], press: ['noted', 'sticky', 'approve'] },
  };
  // What a page is about where none of these sections is.
  const PAGES = { '/books': 'books', '/speaking': 'talks', '/mentoring': 'mentoring', '/agentic-banking': 'review', '/speaker-kit': 'kit', '/ar': 'me' };

  // What a link or a button says, and what that means to him. The first line that fits counts, and an empty one is only a small sign.
  const MEANINGS = [
    [/\b(?:remove|unsave|unbookmark|close|hide|cancel)\b|إغلاق/i, []],
    [/\b(?:download|copy|print|pdf|epub|txt|jpg|png|bookmark|save)\b|تحميل|تنزيل|نسخ|طباعة|احفظ/i, ['catch']],
    [/\b(?:next|previous|prev|earlier|later)\b|السابق|التالي/i, []],
    [/\b(?:amazon|buy|order|kindle)\b/i, ['thanks', 'celebrate', 'love']],
    [/\b(?:newsletters?|subscribe|e-?mail)\b|النشرة|اشترك/i, ['mail']],
    [/\b(?:call|contact|phone|whatsapp)\b|تواصل/i, ['call', 'mail']],
    [/\binvite\b|دعو/i, ['meet', 'come']],
    [/\b(?:mentor(?:ed|ing)?|schedule|appointment|adplist)\b|إرشاد|موعد/i, ['watch', 'meet', 'come']],
    [/\b(?:listen|spotify|podcast|episodes?|music|sound|audio)\b|بودكاست|سبوتيفاي|حلقات/i, ['headphones', 'dance', 'hum']],
    [/\b(?:photos?|gallery|pictures?)\b|صور/i, ['photo', 'look']],
    [/\b(?:talks?|keynotes?|speaking|speaker|stage)\b|محاضر|متحدث/i, ['microphone', 'clap']],
    [/\b(?:watch|youtube|video|see)\b|يوتيوب/i, ['look', 'clap']],
    [/\b(?:certificates?|certifications?|credentials?|badges?)\b|شهاد/i, ['medal', 'proud']],
    [/\b(?:recommendations?|testimonials?|reviews?)\b/i, ['shy', 'thanks']],
    [/\b(?:search|find|filter|browse)\b|ابحث|تصف/i, ['search', 'find']],
    [/\b(?:calculat\w*|scenario|completion rate)\b|\d%|حاسب/i, ['count', 'think']],
    [/\b(?:toolkit|agile at work|boards?|templates?|checklist|retrospective)\b/i, ['sticky', 'noted']],
    [/\b(?:exercise|prepare|prompt|decision|reset)\b|تمرين/i, ['noted', 'idea']],
    [/\b(?:open|look inside|explore|3d|preview|discover)\b|افتح|استكشف/i, ['present', 'after-you']],
    [/\b(?:chapters?|e?books?|read|articles?|stor(?:y|ies)|guide|comics?|writing|thoughts)\b|كتاب|كتب|اقرأ|قصة/i, ['read', 'books', 'idea']],
    [/\b(?:linkedin|follow|share)\b|لينكدإن/i, ['love', 'thanks']],
  ];
  const PLAIN = ['approve', 'snap', 'nod'];
  // In the career he plays the part of what is chosen. The names are those of Js/career-objects-3d.js.
  const ROLES = {
    hourglass: ['watch'], lectern: ['lecture'], book1: ['read'], book2: ['books'], podcast: ['headphones'], database: ['search'], star: ['wow'],
    board: ['sticky'], medals: ['clap'], microphone: ['microphone'], cap: ['celebrate'], bars: ['small'], bubbles: ['listen'], trophy: ['cheer'],
    certificate: ['medal'], coins: ['snap'], rocket: ['jump'], briefcase: ['jacket'], scales: ['balance'], shop: ['present'], shield: ['strong'],
    bank: ['after-you'], globe: ['look-far'],
  };
  // What he does when something that lay over him is gone.
  const AFTER = { '.cert-viewer': ['medal', 'clap'], '#session-viewer': ['photo', 'clap'], '#gameOverlay': ['cheer'], '#guestbookOverlay': ['thanks'], '#trophyOverlay': ['proud'], '#shareOverlay': ['love'], '#viewer3dOverlay': ['wow'] };
  // These go on until the visitor is done.
  const LASTING = new Set(['glide', 'soar', 'run', 'run-back', 'push', 'pull']);

  const CONTROL = 'a[href],button,select,summary,input,textarea,[role=button]', SCENE = 'canvas,input[type=range]';
  const TEXT = 'input:not([type=range],[type=checkbox],[type=radio],[type=button],[type=submit]),textarea,[contenteditable=true]';
  const SEARCH = 'input[type=search],input.lb-search-bar,input.blog-search';
  const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
  const meaning = words => MEANINGS.find(([said]) => said.test(words))?.[1];
  const wordsOf = thing => [thing.getAttribute('aria-label') || thing.textContent, thing.title, thing.hasAttribute('download') && 'download',
    thing.matches('[href^="tel:"],[href^="mailto:"]') && 'contact', thing.matches('[data-turn]') && 'next'].filter(Boolean).join(' ');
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

  function watch(host, amr, { free, load, lean }) {
    const off = new AbortController(), timers = {}, now = () => performance.now(), page = location.pathname.replace(/\.html$|\/$/g, '');
    const later = (name, ms, action) => { clearTimeout(timers[name]); timers[name] = setTimeout(action, ms); };
    const on = (target, types, action, capture = false) => { for (const type of types.split(' ')) target.addEventListener(type, action, { signal: off.signal, passive: true, capture }); };
    const box = () => host.getBoundingClientRect();
    // This visit: the sections he has remarked on, how long the visitor stayed in each, what he did last, and where he stood on the page before.
    const visit = recall('sessionStorage', 'amr-visit-v1', { seen: [], liked: {}, played: [], at: 0 });
    const save = () => keep('sessionStorage', 'amr-visit-v1', visit);
    // He loads the pictures for these reactions, or whole sheets.
    const bring = names => window.AmrParts.bring(names);

    // ---------------------------------------------------------------- his manners

    // The livelier the visitor, the livelier he is. It fades within half a minute.
    let energy = 0, stirred = now(), calledFor = false;
    const lively = () => energy * Math.exp((stirred - now()) / 24000);
    function stir(much) {
      energy = Math.min(1, lively() + much);
      stirred = now();
      if (!calledFor) { calledFor = true; load(); bring(['things']); }         // somebody is here, so it is time for his other pictures
    }

    // The top thing at the place where he stands, if it is not himself. Then nobody can see him.
    function cover() {
      const over = document.elementFromPoint(...middle(box()));
      return host.contains(over) ? null : over || document.body;
    }
    const typing = field => document.activeElement !== field && !!document.activeElement?.matches?.(TEXT);

    let mine = null, quietSince = -Infinity, movedAt = -Infinity, held = false;
    // He stays in the main pose of what he does, for as long as he points or sleeps.
    const freeze = on => { if (on !== held) amr.hold(held = on); };
    // Plays one of these reactions, unless something more important is going on. field: where the visitor types, if it is about that.
    // from: the thing or the place that gives him something to catch.
    function act(level, names, field, from) {
      const time = now(), age = mine ? time - mine.at : Infinity;
      if (level < POINT && (amr.playing || time - movedAt < 400 || time - pressedAt < 1500 || time - quietSince < (level === REMARK ? 3200 - 2200 * lively() : 20000))) return false;
      // He points at the next thing when the best part of his last answer is over.
      const over = level === POINT && mine?.level === ANSWER && age > 1000 && mine.name !== 'walk' && !LASTING.has(mine.name);
      if (amr.playing && !over && level < (mine?.level || FLIGHT)) return false;
      if (!free() || level < FLIGHT && typing(field) || cover()) return false;
      // One answer may be seen before the next one comes.
      if (level === mine?.level && age < 380) { later('next', 380 - age, () => act(level, names, field, from)); return true; }
      const name = pick(names);
      if (!name) return false;
      if (level > POINT) lower();
      if (name === 'catch' && from) see(...middle(from.getBoundingClientRect()));
      host.classList.remove('amr-outside');
      freeze(level === POINT);
      clearTimeout(timers.next);
      const own = mine = { name, level, at: time };
      visit.played = [...visit.played.filter(old => old !== name), name];
      save();
      const goesOn = LASTING.has(name) || name === 'type' && field;
      amr.play(name, goesOn ? Infinity : 1).then(() => {
        if (mine === own) mine = null;
        if (level !== FLIGHT) quietSince = now();
      });
      if (name === 'catch' && from) toss(from, host.querySelector('.amr-figure'));
      return true;
    }
    // Ends what goes on until the visitor is done.
    function done(...names) {
      if (!names.includes(mine?.name)) return;
      mine = null;
      amr.rest();
    }
    // The one he has not done for the longest time. If its pictures are still on their way, the next one has to do.
    function pick(names) {
      const known = names.filter(name => window.AmrParts?.has(name)).sort((a, b) => visit.played.indexOf(a) - visit.played.indexOf(b));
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
      if (!free() || now() - signedAt < 160) return;
      signedAt = now();
      if (++signs % 2) amr.nudge('nod', .6);
      else amr.nudge('beat', 'left');
    }

    // ---------------------------------------------------------------- where he stands

    // How far he is from his corner, and where he belongs, both in pixels of the page.
    let at = visit.at, goal = at;
    visit.at = 0;
    const put = (x, name = '--amr-shift') => {
      if (name === '--amr-shift') at = x;
      host.style.setProperty(name, x.toFixed(1) + 'px');
    };
    // He walks there, and the button moves along with him. Where he can't walk, or when something else comes first, he hops.
    async function go(to, name, from = at) {
      if (!amr.walks) return hop(to, name);
      const own = mine = { name: 'walk', level: ANSWER, at: now() };
      if (!name) goal = to;
      host.classList.remove('amr-hops');
      const size = name ? 1 : box().width / host.offsetWidth;       // while the visitor reads on a phone he is smaller, and so are his steps
      const arrived = await amr.walk((to - from) / size, gone => put(from + gone * size, name));
      if (mine === own) mine = null;
      if (!arrived && (name || goal === to)) hop(to, name);
      return arrived;
    }
    function hop(to, name) {
      if (!name) goal = to;
      host.classList.add('amr-hops');
      put(to, name);
      amr.nudge('leap', 64);
      return true;
    }
    // On the first page of a visit he comes from outside. On every other page he comes from where he was on the page before.
    async function arrive() {
      if (!host.classList.contains('amr-outside')) return makeRoom();
      await bring(['walk', 'heads']);
      const r = box(), out = innerWidth - r.left + r.width * .12;
      put(out, '--amr-walk');
      host.classList.remove('amr-outside');
      return go(0, '--amr-walk', out);
    }
    // To another page of this site he walks along with the visitor.
    function leave(link, e) {
      if (!link.href || link.target && link.target !== '_self' || link.hasAttribute('download') || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return false;
      const to = new URL(link.href);
      if (to.origin !== location.origin || to.pathname === location.pathname || /\.(?!html)\w+$/.test(to.pathname) || !free() || cover()) return false;
      if (box().left - at + goal - 96 < 12) return false;
      go(goal - 96);
      later('room', 6000, makeRoom);        // in case it was no other page after all
      return true;
    }
    on(window, 'pagehide', () => { visit.at = Math.round(at); save(); });

    // He steps aside when he stands in front of a button or a link, and comes back when his place is free again. Where only his name
    // below him lies over one, the name goes.
    // Resolves to false if something else came first.
    async function makeRoom() {
      if (!free() || cover()) return;
      if (amr.playing === 'walk') return later('room', 400, makeRoom);
      const area = r => Math.max(0, r.right - r.left) * Math.max(0, r.bottom - r.top), home = box().left - at, name = host.querySelector('.amr-caption');
      const hides = (part, far, much) => {
        const { left: from, top, bottom, width, height } = part.getBoundingClientRect(), left = from + far - at;
        const places = [.1, .5, .9].flatMap(u => [.08, .36, .64, .92].map(v => [left + width * u, top + height * v]));
        return places.some(place => {
          const el = document.elementsFromPoint(...place).find(el => !host.contains(el))?.closest(CONTROL), r = el?.getBoundingClientRect();
          return el && area({ left: Math.max(r.left, left), right: Math.min(r.right, left + width), top: Math.max(r.top, top), bottom: Math.min(r.bottom, bottom) }) > area(r) * much;
        });
      };
      const next = [0, -96, -192].find(far => home + far > 12 && !hides(host, far, .3)) || 0;
      if (name) host.classList.toggle('amr-nameless', hides(name, next, .06));
      if (next === goal && next === at) return;
      return amr.playing ? hop(next) : go(next);
    }

    // ---------------------------------------------------------------- the page moves

    // Where the page rushes past he hangs in the air: under an umbrella on the way down, and on balloons on the way up. When it is
    // very fast he runs, and needs a rest afterwards. When it stops he lands.
    let y = scrollY, speed = 0, way = 0, began = 0, headed = 0, flight = '', flownAt = 0, nextFlight = 0, ran = false, aloft = false;
    on(window, 'scroll', () => {
      const time = now(), gap = time - movedAt, step = (scrollY - y) / innerHeight;
      y = scrollY;
      movedAt = time;
      active();
      if (gap > 200 || step * way < 0) { began = time; way = 0; }
      if (gap > 200) speed = 0;
      else speed += (step / Math.max(gap, 4) * 1000 - speed) * (1 - Math.exp(-gap / 70));
      way += step;
      stir(Math.min(.04, Math.abs(step) * .1));
      if (!aloft) { aloft = true; bring(['glide', 'soar', 'run', 'run-back']); }
      if (!free()) return;
      clearTimeout(timers.hover);
      amr.ride(speed);
      if (gap > 200 || time - headed > 150) { headed = time; see(innerWidth - 300 + at, innerHeight + (step < 0 ? -600 : 240)); }        // he looks the way the page goes
      if (Math.abs(speed) > .8 && Math.abs(way) > .45 && time - began > 140 && time > nextFlight) {
        const name = Math.abs(speed) > (flight.startsWith('run') ? 3 : 4.5) ? (speed < 0 ? 'run-back' : 'run') : speed < 0 ? 'soar' : 'glide';
        nextFlight = time + 220;
        if (name !== flight && act(FLIGHT, [name])) { flownAt ||= time; flight = name; ran ||= name.startsWith('run'); }
      }
      later('land', flight ? Math.max(260, 900 - (time - flownAt)) : 160, land);       // so long that his umbrella can be seen
    });
    function land() {
      const from = flight, tired = ran || flownAt && now() - flownAt > 6000;
      amr.ride(0);
      flight = '';
      flownAt = 0;
      ran = false;
      if (mine?.level === FLIGHT) done(mine.name);
      glimpse();
      later('stay', 450, stay);
      later('room', 220, async () => {
        const walked = await makeRoom();
        if (walked === false) return;
        if (walked) later('stay', 200, stay);
        const end = scrollY + innerHeight > document.documentElement.scrollHeight - 4;
        if (tired) answer(['phew']);
        else if (end && !visit.thanked && now() > 15000) visit.thanked = answer(['thanks']);
        else if (from && scrollY < 2) answer(['cheer', 'jump']);
      });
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
      later('stay', 450, stay);
    }, { rootMargin: '-42% 0px -42% 0px' });
    for (const [name, { at }] of Object.entries(TOPICS)) for (const el of document.querySelectorAll(at)) { topicOf.set(el, name); sections?.observe(el); }
    let scene = null, presented = false;
    function stay() {
      // The first 3D scene that opens on the page while the visitor looks: he shows the way to it.
      const r = !presented && scene?.getBoundingClientRect();
      if (r && r.top < innerHeight * .6 && r.bottom > innerHeight * .4 && (presented = act(REMARK, ['present']))) return;
      if (!topic || visit.seen.includes(topic)) return;
      if (now() - topicSince < 400 || !act(REMARK, TOPICS[topic].stays)) { if (free()) later('stay', 600, stay); return; }       // as soon as he may
      visit.seen.push(topic);
      save();
    }
    // Where the page comes to rest he looks at the title of what is there now.
    function glimpse() {
      const r = [...inside].at(-1)?.querySelector('h1,h2,h3')?.getBoundingClientRect();
      if (r?.width && r.top > 0 && r.bottom < innerHeight && free()) see(...middle(r));
    }
    on(document, 'amr:scene', e => { scene = e.target; later('stay', 700, stay); });
    function interest() {
      const [name, much] = Object.entries(visit.liked).filter(([name]) => TOPICS[name]).sort((a, b) => b[1] - a[1])[0] || ['', 0];
      return much > 8 ? name : '';
    }

    // ---------------------------------------------------------------- the pointer

    let nextFar = 0, last = null, turned = 0, nextFright = 0, near = 0, was = { x: 0, y: 0, time: 0 }, swift = 0;
    // The pointer passes many links on its way. Where it slows down, it means one.
    const slows = () => swift < .4 || now() - was.time > 50;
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
    let nextBye = 0;
    on(document.documentElement, 'pointerleave', e => {
      hover(null);
      come(0);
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
      if (finger && !thing) later('lower', 600, lower);
      else clearTimeout(timers.lower);
      if (thing && thing !== known) later('hover', 70, notice);
    }
    function notice() {
      if (!under) return;
      if (slows() && pointTo(was.x, was.y)) { known = under; later('known', 6000, () => { known = null; }); }
      else later('hover', slows() ? 250 : 40, notice);
    }
    function pointTo(x, y) {
      if (now() < nextPoint || !act(POINT, [x < middle(box())[0] ? 'there' : 'show'])) return false;
      finger = true;
      amr.point(x, y);
      later('tired', 7000, lower);
      return true;
    }
    function lower() {
      if (!finger) return;
      finger = false;
      nextPoint = now() + 700;
      clearTimeout(timers.lower);
      clearTimeout(timers.tired);
      freeze(false);
      later('finger', 500, () => amr.point());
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
    });
    function drag(e) {
      if (!grip || !e.isPrimary || !free()) return;
      const dx = e.clientX - grip.x, helps = ['push', 'pull'].includes(mine?.name);
      grip.x = e.clientX;
      grip.way += Math.abs(dx);
      grip.course = clamp(grip.course * .9 + dx, -80, 80);
      stir(Math.abs(dx) / 4000);
      see(e.clientX, e.clientY);
      const name = grip.course < 0 ? 'push' : 'pull';
      if (grip.way > 24 && Math.abs(grip.course) > 12 && mine?.name !== name && now() - grip.since > (helps ? 420 : 50) && act(ANSWER, [name])) grip.since = now();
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
      if (grip) { clearTimeout(timers.next); done('push', 'pull'); }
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
      later('cover', 180, uncover);
      const thing = e.target.closest?.(CONTROL), time = now();
      // Many clicks in a hurry are too loud for him.
      rush = [...rush.filter(at => time - at < 2200), time];
      if (rush.length > 5 && time > nextRush && answer(['ears'])) { nextRush = time + 25000; rush = []; return; }
      if (!thing) {
        if (e.detail > 3) answer(['ask-you']);        // somebody looks for something that isn't there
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
      if (again > 1) return again === 5 && answer(['count']) || again === 10 && answer(['cheer', 'clap']) || sign();
      const names = meaning(wordsOf(thing)) || TOPICS[about]?.press || PLAIN;
      if (!names.length || !answer(names, undefined, thing)) sign();
    });
    // A viewer, a menu or a game was over him, and now it is gone.
    function uncover() {
      if (!free()) return;
      const top = cover();
      if (top) { over = top; return later('cover', 250, uncover); }
      const names = over && Object.entries(AFTER).find(([at]) => over.closest(at))?.[1];
      over = null;
      if (names) told(names);
    }
    on(document, 'keyup', () => later('cover', 180, uncover));

    // What the scenes and tools of the page tell him.
    let short = false;
    on(document, 'amr:career', e => { if (now() - activeAt < 1500) told(ROLES[e.detail] || TOPICS.career.press); });
    on(window, 'amr:book', e => told(e.detail > 2 ? ['love', 'clap', 'cheer'] : ['approve', 'nod']));
    on(document, 'amr:review', e => {
      toldAt = now();
      later('sum', 160, () => {
        const was = short;
        short = e.detail < 0;
        if (now() - activeAt < 1500) told(short ? ['stop', 'no', 'hot'] : was ? ['phew'] : ['approve', 'snap']);
      });
    });
    on(window, 'amr:theme', () => {
      toldAt = now();
      later('theme', 60, () => told(document.documentElement.dataset.amrTheme === 'dark' ? ['torch', 'light'] : ['shades', 'shade']));
    });
    on(window, 'amr:scene-open', () => told(['present', 'wow']));
    let nextPrize = 0;                    // several of them can come at once, and they never interrupt him
    on(window, 'AmrOS:AchievementUnlocked', function prize() {
      if (now() < nextPrize) return;
      if (amr.playing) later('prize', 700, prize);
      else if (answer(['cheer', 'clap'])) nextPrize = now() + 30000;
    });
    on(window, 'offline', () => told(['sorry']));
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
      if (e.target.matches(TEXT)) later('field', 60, () => {
        // Some fields are there for a moment only, and some come with a press that he has answered already.
        if (document.activeElement === e.target && (pressed === e.target || now() - pressedAt > 700)) answer(['listen'], e.target);
      });
      else later('hover', 160, () => { if (document.activeElement === e.target) pointTo(...middle(e.target.getBoundingClientRect())); });
    });
    // From the second letter on he types along, for as long as letters come, but not for more than a few seconds. In a search field he
    // takes his magnifying glass.
    let typist = 0, keys = 0, value = null;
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
      later('typed', 1100, () => { typist = keys = 0; done('type'); });
      if (mine?.name === 'type') { amr.nudge('tap', 1); if (now() - typist > 9000) done('type'); return; }
      if (++keys > 1 && !typist && field === document.activeElement && now() - toldAt > 150 && answer([field.matches(SEARCH) ? 'search' : window.AmrParts.ready('type') ? 'type' : 'noted'], field)) typist = now();
    });
    on(document, 'change', e => { if (e.target.matches?.('select')) answer(['search', 'approve']); });
    on(document, 'submit', e => later('submit', 180, () => answer([e.target.querySelector?.('[type=email]') ? 'mail' : 'good-luck'])));
    // What is copied flies to him as well.
    on(document, 'copy', () => {
      const words = document.getSelection(), from = words?.rangeCount && !words.isCollapsed && words.getRangeAt(0);
      if (from && now() - toldAt > 150) answer(['catch'], undefined, from);
    });
    let nextSelect = 0;
    on(document, 'selectionchange', () => {
      const words = document.getSelection();
      if (!words?.rangeCount || words.isCollapsed) return clearTimeout(timers.select);
      later('select', 350, () => {
        const r = words.rangeCount && !words.isCollapsed && words.getRangeAt(0).getBoundingClientRect();
        if (!r?.width || now() < nextSelect || typing()) return;
        nextSelect = now() + 15000;
        pointTo(...middle(r));
      });
    });

    // ---------------------------------------------------------------- time goes by

    let activeAt = now(), pastime = 0, nextAlong = now() + 45000, wide = innerWidth, nextWobble = 0;
    function active() {
      const slept = mine?.name === 'doze', read = mine?.name === 'sit-read';
      activeAt = now();
      pastime = 0;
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
      if (time > nextAlong && still < 25 && time - pressedAt > 25000 && lively() < .6 && act(PASTIME, ['lean', 'shh', 'read-along'])) nextAlong = time + 60000;
      const list = [[40, 'lean'], [75, night || hour >= 18 ? 'yawn' : 'stretch'], [120, night ? 'doze' : hour < 11 ? 'coffee' : 'sit-read'], [170, 'watch'], [210, 'juggle'], [270, night ? 'sneeze' : 'doze'], [350, 'knock']];
      const [after, name] = list[pastime] || [Infinity];
      if (still < after || !act(PASTIME, [name])) return;
      pastime++;
      if (name === 'doze') { freeze(true); later('nap', 40000, () => freeze(false)); }
    }
    on(window, 'resize', () => {
      later('room', 300, makeRoom);
      if (Math.abs(innerWidth - wide) < 80) return;
      wide = innerWidth;
      if (now() < nextWobble || !matchMedia('(pointer: fine)').matches) return;
      nextWobble = now() + 20000;
      later('wobble', 120, () => answer(['balance']));
    });
    let hiddenAt = 0;
    on(document, 'visibilitychange', () => {
      if (document.hidden) { hiddenAt = now(); save(); return; }
      const away = now() - hiddenAt;
      activeAt = now();
      if (away > 5000) later('back', 160, () => answer(left ? ['welcome-back', 'peekaboo', 'hello'] : ['peekaboo', 'welcome-back']));
      left = false;
    });

    // Back on a page that the browser had kept: other pages have added to the memory since then.
    on(window, 'pageshow', e => {
      if (!e.persisted) return;
      Object.assign(visit, recall('sessionStorage', 'amr-visit-v1', visit), { at: 0 });
      later('room', 700, makeRoom);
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
        if (answer(fresh ? TOPICS[PAGES[page]].stays : hour < 6 || hour >= 21 ? ['yawn', 'nod'] : hour < 10 ? ['coffee', 'nod'] : ['nod']) && fresh) visit.seen.push(PAGES[page]);
        return;
      }
      const visitor = recall('localStorage', 'amr-visitor-v1', { day: '' });
      visit.greeted = answer(visitor.day && visitor.day !== day ? ['welcome-back', 'hello'] : ['hello']);
      if (!visit.greeted) return again();
      save();
      keep('localStorage', 'amr-visitor-v1', { day });
      const holiday = window._holidayEngine?.detect?.()?.name || '';
      const festive = /ramadan|eid/i.test(holiday) ? 'lantern' : ['1-1', '12-31'].includes(today) || /new-year|christmas/i.test(holiday) ? 'celebrate' : '';
      if (festive) later('festive', 5500, () => answer([festive]));
    }

    later('tick', 5000, tick);
    later('weather', 14000, weather);
    later('room', 5000, makeRoom);
    bring(['walk', 'heads']);
    return {
      welcome, answer, interest,
      stop() {
        off.abort();
        sections?.disconnect();
        for (const timer of Object.values(timers)) clearTimeout(timer);
        freeze(false);
        lean(0, 0);
        host.classList.remove('amr-outside', 'amr-hops');
        for (const name of ['--amr-near', '--amr-shift', '--amr-walk']) host.style.removeProperty(name);
        save();
      },
    };
  }

  window.AmrMind = Object.freeze({ watch, toss, meaning, TOPICS, PAGES, MEANINGS, ROLES, AFTER, PLAIN });
})();
