/* What Amr notices on the page, and how he answers.
 *
 * Js/amr-sprite.js starts this as soon as he can move. He walks into the page, looks where the pointer is, points at the link it
 * rests on, and leans in when it comes close. The page moves him as if it were wind: he stands in it, falls with it, ducks, lands and
 * stumbles, and where it rushes past he takes an umbrella, a rope, a flying book or a jetpack. He catches what is downloaded, pushes
 * and pulls along when something is dragged, plays the part of whatever is chosen in the career, knows what every section is about,
 * and leaves for the next page on his skateboard or through a door. He climbs on the card where the visitor puts him, leans against
 * the edge of the screen, holds up his hand for a high five at the end of a page, and plays three small games, see Js/amr-games.js.
 * He presses, polishes and pulls the buttons and cards of the page itself, see Js/amr-props.js.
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
 *   const mind = AmrMind.watch(host, amr, { free, load, lean, may, season, games, props })
 *                                        may(name): whether this is the time for it, such as coffee. season(): 'ramadan' or a feast.
 *                                        games(): loads Js/amr-games.js, and props(): Js/amr-props.js
 *   mind.welcome()                       he walks in and greets, or rides over from the page before and goes on with what this one is about
 *   mind.answer(['approve', 'nod'])      he does the one he has not done for the longest time. False if something keeps him from it
 *   mind.interest()                      the section the visitor cared for most: a name from TOPICS, or ''
 *   mind.carry(event)                    the visitor picks him up at this place, see Js/amr-sprite.js. False if that can't be now
 *   mind.follow(x, y)                    he is carried there, and with mind.drop() put down. There he stays for the rest of the visit
 *                                        On the edge of a card he sits down
 *   mind.step(-96, 0)                    with the keys: so far to the side and up or down. Without numbers he goes back to his corner
 *   mind.play('ball')                    a small game, see Js/amr-games.js. True when it has begun
 *   mind.claps(x, y)                     the visitor claps his palm, if he holds one up there
 *   mind.tips(x)                         the phone is tilted so far to the side that he slides
 *   mind.stop()
 *   AmrMind.toss(button, figure)         a sheet of paper flies from the button into his hand */
(() => {
  'use strict';
  if (window.AmrMind) return;

  // What goes before what. An answer replaces an older answer after a moment, and a page that rushes past goes before everything.
  const PASTIME = 1, REMARK = 2, POINT = 3, ANSWER = 4, FLIGHT = 5, CARRIED = 6;

  // Movements that belong together are written as one: 'a>b' is b after a. 'a*3' goes on for three rounds, and 'a*' until the visitor does
  // something else. The names are those of Assets/amr-natural/parts.json.
  const CARD = 'gives-you-his-card', AIR = 'you-are-on-air>thats-a-wrap', SHOW = 'walks-on-stage>your-question-please>your-question-please-back', PANEL = 'takes-the-panel-chair>talks-on-the-panel*3>takes-the-panel-chair-back',
    CHAIR = 'have-a-seat>listens-at-eye-level*3', ROBOT = 'the-wind-up-robot>a-hand-says-stop', BOOK = 'sits-down-with-the-book>reads-and-turns-the-page*>sits-down-with-the-book-back', PAPER = 'catch>safe-in-the-jacket', NAP = 'nods-off*>wakes-up-gently';
  // He invites the visitor with both hands, to what is on this side of him. Usually that is the page: his corner is at its end, and on a
  // page that is read from right to left that is the left one.
  const RTL = document.documentElement.dir === 'rtl', INVITES = { left: 'shows-you-this-one-left>shows-you-this-one-left-back', right: 'please-come-in>please-come-in-back' }, COME = INVITES[RTL ? 'right' : 'left'];
  // The sections. at: where they are. stays: what he does when the visitor stays there. press: his answer to a press there that
  // says nothing more about itself.
  const TOPICS = {
    me: { at: '.author-hero, #bio, #about', stays: [CARD, 'me', 'hips', 'jacket'], press: ['handshake', 'bow-hand-on-heart', 'boop', 'wink', 'joke', 'me'] },
    books: { at: '.book-shelf, #books, #the-bilingual-executive', stays: ['takes-a-book-from-the-shelf', 'this-one-is-for-you', 'a-bank-of-paper', 'books', 'read', 'show'], press: ['takes-a-book-from-the-shelf', 'a-bank-of-paper', 'tips-the-row-over', 'this-one-is-for-you', 'read', 'books', 'thumbs', 'love', 'show'] },
    comics: { at: '#agile-at-work, #agile-volume-2', stays: ['who-agreed', 'hangs-a-note-on-the-line', 'moves-the-card', 'sticky', 'joke', 'juggle'], press: ['hangs-a-note-on-the-line', 'moves-the-card', 'who-agreed', 'sticky', 'guns', 'joke', 'idea'] },
    podcast: { at: '#podcast, #voices', stays: [AIR, 'headphones', 'whistle', 'hum', 'dance'], press: ['conducts-the-wave*2', 'dances-on-the-beat*2', 'headphones', 'dance', 'whistle', 'hum'] },
    talks: { at: '.tour, #sessions, #topics, #speaking', stays: [SHOW, PANEL, 'microphone', 'ta-da', 'photo', 'lecture', 'clap'], press: ['your-question-please', 'clap', 'photo', 'impressed', 'microphone', 'lecture', 'snap'] },
    career: { at: '.career', stays: ['puts-up-a-flag', 'weighs-it-up', 'hips', 'proud', 'strong'], press: ['puts-up-a-flag', 'proud', 'hips', 'jacket'] },
    skills: { at: '#skillsTimeline', stays: ['coin-and-cog', 'type', 'strong', 'count'], press: ['coin-and-cog', 'idea', 'focus', 'type', 'count', 'strong'] },
    certificates: { at: '#certGrid', stays: ['hangs-it-straight', 'medal', 'hips', 'cheer'], press: ['hangs-it-straight', 'medal', 'impressed', 'proud', 'clap'] },
    praise: { at: '.tc-section', stays: ['keeps-the-kind-note', 'bow-hand-on-heart', 'shy', 'thanks'], press: ['bow-hand-on-heart', 'keeps-the-kind-note', 'thanks', 'wink', 'love', 'shy'] },
    writing: { at: '#linkedinFeed, .content-hub-tabs, #inlineArticleFeed', stays: ['writes-and-crosses-out*3', 'hangs-a-note-on-the-line', 'mail', 'write', 'think'], press: ['writes-and-crosses-out*2', 'write', 'read', 'mail'] },
    mentoring: { at: '#fintech-careers', stays: [CHAIR, 'meet', 'folded', 'watch', 'listen'], press: ['handshake', 'watch', 'ask-me', 'listen', 'come', 'meet'] },
    review: { at: '#example, #review-time', stays: [ROBOT, 'counts-the-visitors*2', 'count', 'doubt', 'think'], press: ['two-ways', 'count', 'focus', 'think'] },
    pilot: { at: '#pilot', stays: ['two-ways', 'ticks-off-the-rows', 'noted', 'idea'], press: ['ticks-off-the-rows', 'reads-before-he-signs', 'noted', 'thumbs', 'approve'] },
    kit: { at: '#introductions, #resources', stays: [COME, 'after-you', 'sticky', 'noted'], press: [CARD, 'noted', 'salute', 'sticky', 'approve'] },
  };
  // What a page is about where none of these sections is.
  const PAGES = { '/books': 'books', '/agile-at-work-vol-2': 'comics', '/speaking': 'talks', '/mentoring': 'mentoring', '/agentic-banking': 'review', '/speaker-kit': 'kit', '/ar': 'me' };

  // What a link or a button says, and what that means to him. The first line that fits counts, and an empty one is only a small sign.
  const MEANINGS = [
    [/\b(?:remove|unsave|unbookmark|close|hide)\b|إغلاق/i, []],
    [/\b(?:reset|clear|cancel|start over)\b/i, ['crumples-and-throws', 'wipes-it-clean', 'approve']],
    [/\bqr\b/i, ['turns-the-big-card', 'scans-the-code', 'spins-the-little-globe', 'look']],
    [/^\W*(?:back to )?top\b|↑/i, ['takes-the-lift-up', 'soar']],
    [/\b(?:share|copy link)\b|مشاركة/i, ['paper-plane', 'rolls-up-the-line', 'love']],
    [/\b(?:unlock|secret|challenge|troph(?:y|ies))\b/i, ['cracks-the-safe', 'lifts-the-cup', 'cheer']],
    [/\b(?:download|copy|print|pdf|epub|txt|jpg|png|bookmark|save)\b|تحميل|تنزيل|نسخ|طباعة|احفظ/i, [PAPER, 'catch']],
    [/^\W*(?:next|previous|prev|earlier|later)\b|السابق|التالي/i, []],
    [/\b(?:tools|menu|settings|options)\b/i, ['cracks-the-safe', 'hands-you-the-menu', 'checks-his-switches', 'come']],
    [/\b(?:globe|world|map|countries)\b/i, ['spins-the-globe*2', 'spins-the-little-globe', 'turns-the-map-round', 'look-far']],
    [/\b(?:everything as a list|checklist|all rows)\b/i, ['unfolds-the-long-strip', 'ticks-off-the-rows', 'turns-the-map-round', 'noted']],
    [/\b(?:arcade|games?|play now)\b/i, ['steers-the-game*2', 'cheer']],
    [/\b(?:dark|light|theme)\b/i, ['pulls-the-light-cord', 'torch']],
    [/\b(?:amazon|buy|order|kindle|free (?:book|copy|summary))\b/i, ['takes-a-book-from-the-shelf', 'this-one-is-for-you', 'thanks', 'thumbs', 'celebrate', 'love']],
    [/\b(?:newsletters?|subscribe|e-?mail)\b|النشرة|اشترك/i, ['off-goes-the-letter', 'mail']],
    [/\b(?:call|contact|phone|whatsapp)\b|تواصل/i, [CARD, 'call', 'mail']],
    [/\b(?:guest ?book|sign)\b/i, ['signs-the-book', 'hangs-a-note-on-the-line', 'noted']],
    [/\binvite\b|دعو/i, ['handshake', 'bow-hand-on-heart', 'meet', 'salute', 'come']],
    [/\b(?:mentor(?:ed|ing)?|schedule|appointment|adplist)\b|إرشاد|موعد/i, ['handshake', CHAIR, 'watch', 'cuff', 'salute', 'meet', 'come']],
    [/\b(?:listen|spotify|podcast|episodes?|music|sound|audio)\b|بودكاست|سبوتيفاي|حلقات/i, [AIR, 'conducts-the-wave*2', 'dances-on-the-beat*2', 'headphones', 'whistle', 'dance', 'hum']],
    [/\b(?:photos?|gallery|pictures?)\b|صور/i, ['frames-it-with-his-fingers', 'photo', 'looks-at-the-picture*2', 'look']],
    [/\bpanels?\b/i, [PANEL, 'microphone']],
    [/\b(?:talks?|keynotes?|speaking|speaker|stage)\b|محاضر|متحدث/i, [SHOW, 'microphone', 'ta-da', 'clap']],
    [/\b(?:watch|youtube|video|see)\b|يوتيوب/i, ['claps-the-slate', 'look', 'clap']],
    [/\b(?:certificates?|certifications?|credentials?|badges?)\b|شهاد/i, ['hangs-it-straight', 'medal', 'hips', 'proud']],
    [/\b(?:human review|agent (?:should )?stop|agentic banking|banking case)\b/i, [ROBOT, 'stop', 'focus', 'think']],
    [/\b(?:recommendations?|testimonials?)\b/i, ['keeps-the-kind-note', 'shy', 'thanks']],
    [/\b(?:search|find|filter|browse)\b|ابحث|تصف/i, ['search', 'find']],
    [/\b(?:calculat\w*|scenario|completion rate|review (?:time|capacity))\b|\d%|حاسب/i, ['count', 'focus', 'think']],
    [/\b(?:bilinguals?|executive)\b/i, ['coin-and-cog', 'a-bank-of-paper', 'idea']],
    [/\b3d\b/i, ['opens-the-book-like-a-door', 'cuts-the-ribbon', 'present', 'ta-da', 'after-you']],
    [/\b(?:toolkit|agile at work|boards?|templates?|checklist|retrospective)\b/i, ['moves-the-card', 'sticky', 'noted']],
    [/\b(?:question|conversations?)\b/i, ['your-question-please', 'listen']],
    [/\b(?:exercise|prepare|prompt|decision)\b|تمرين/i, ['two-ways', 'noted', 'idea']],
    [/\b(?:open|look inside|explore|preview|discover)\b|افتح|استكشف/i, [COME, 'present', 'ta-da', 'after-you']],
    [/\b(?:chapters?|e?books?|read|articles?|stor(?:y|ies)|guide|comics?|writing|thoughts)\b|كتاب|كتب|اقرأ|قصة/i, ['this-one-is-for-you', 'read', 'books', 'idea']],
    [/\b(?:linkedin|follow)\b|لينكدإن/i, [CARD, 'love', 'guns', 'thanks']],
  ];
  const PLAIN = ['thumbs', 'wink', 'snap', 'guns', 'approve', 'salute', 'nod'];
  // The links that matter most. He shows the way to them with both hands, on each side.
  const WANTED = /\b(?:amazon|buy|order|invite|mentoring session)\b|دعو/i, HOST = { left: ['shows-you-this-one-left', 'this-one'], right: ['please-come-in', 'shows-you-this-one-right'] };
  // In the career he plays the part of what is chosen. The names are those of Js/career-objects-3d.js.
  const ROLES = {
    hourglass: ['moves-the-card', 'watch'], lectern: [SHOW, 'lecture'], book1: ['a-bank-of-paper', 'read'], book2: [ROBOT, 'books'], podcast: ['coin-and-cog', AIR, 'headphones'], database: ['search'], star: ['yes-that-worked', 'wow', 'impressed'],
    board: ['moves-the-card', 'sticky'], medals: ['hangs-it-straight', 'clap'], microphone: [PANEL, 'microphone'], cap: ['the-doctors-cap', 'celebrate'], bars: ['small', 'impressed'], bubbles: [CHAIR, 'listen'], trophy: ['yes-that-worked', 'cheer', 'ta-da'],
    certificate: ['hangs-it-straight', 'medal'], coins: ['snap'], rocket: ['jumps-for-real', 'rocket', 'jump'], briefcase: ['two-ways', 'jacket'], scales: ['weighs-it-up', 'balance', 'doubt'], shop: ['handshake', 'present'], shield: ['stands-at-ease-and-salutes', 'strong', 'hips'],
    bank: [COME, 'after-you', 'ta-da'], globe: ['fly', 'look-far'],
  };
  // What he does when something that lay over him is gone.
  const AFTER = { '.cert-viewer': ['hangs-it-straight', 'medal', 'clap'], '#session-viewer': ['photo', 'clap', 'cuff'], '#gameOverlay': ['yes-that-worked', 'cheer', 'thumbs'], '#guestbookOverlay': ['signs-the-book', 'thanks'], '#gameCaseOverlay': ['hips', 'proud'], '#shareOverlay': ['paper-plane', 'love'], '#globeOverlay': ['wow', 'cheer'], '#tradesOverlay': ['wow', 'thumbs'] };
  const FOLDED = ['folds-it-up-small', 'nod'];              // and after everything else that was closed
  // How the page carries him at a normal speed, when it is fast and when it is very fast: on the way down, and on the way up.
  const FLIGHTS = [[['falls-and-paddles', 'fall'], ['duck']], [['takes-off-on-the-book', 'slides-down-the-rope', 'the-umbrella-lifts-him', 'glide', 'fly'], ['climbs-up-the-rope', 'soar', 'rocket']], [['run'], ['run-back']]];
  const FLIES = new Set(['fly', 'rocket']), TAKE_OFF = new Set(['takes-off-on-the-book', 'the-umbrella-lifts-him']), HELPS = new Set(['push', 'pull', 'pushes-with-real-steps', 'pulls-with-real-steps']);
  // The scenes that he turns with both hands, like a wheel, or on which he rides.
  const STEERS = { '#event-ring': 'steers-the-ring' }, TURNS = '.book-shelf article', PLATE = 'rides-the-turntable', RIDE = 'rides-the-slider';
  // How he lands: softly, after a run or a sudden stop, at the end of a page, and from what he has flown on.
  const DOWN = ['lands-with-two-steps', 'land'], STOPS = ['stumbles-and-saves-it', 'brake'], ARRIVES = 'arrives-at-the-end>high-five-offer*';
  const LANDS = new Set([...DOWN, ...STOPS, 'arrives-at-the-end', 'touchdown', 'set-down', 'takes-off-on-the-book-back', 'the-umbrella-lifts-him-back']);
  // Here he goes on although the visitor moves the pointer, reads on or comes to him.
  const STAYS = new Set(['reads-and-turns-the-page', 'reads-from-right-to-left', 'high-five-offer', 'lies-on-the-edge', 'hangs-from-the-edge', 'dances-on-the-beat', 'while-it-loads', 'padel-ready', 'keeps-the-ball-up', 'leans-on-it-like-a-counter', 'polishes-the-button', 'paints-the-button', 'sifts-the-list', 'bobs-on-the-button', 'plays-the-chips-with-his-feet', 'plays-the-field-like-a-piano', 'rubs-it-out', 'spins-the-ring', 'pumps-the-bar-up']);
  // Something large is on its way.
  const LOADS = ['while-it-loads', 'spins-the-ring', 'pumps-the-bar-up'];
  // How he turns to the side where the visitor is: a little at first, and after a while with his whole body.
  const TURNED = { left: ['turned-left'], right: ['turned-right'] }, ASIDE = { left: ['aside-left'], right: ['aside-right'] }, SIDEWAYS = new Set([TURNED, ASIDE].flatMap(Object.values).flat());
  // What he does when nobody has moved for so many seconds, at different times of the day. The first ones come again and again.
  const CALM = ['shifts-his-weight*2', 'joined', 'behind', 'cuff', 'overhead'];
  const PASTIMES = {
    day: [[40, ['leans', 'lean', 'folded']], [58, ['tidies-his-name-sign', 'cuff']], [75, ['a-good-stretch', 'stretch']], [100, ['bless-you', 'whistle', 'watch']], [125, [BOOK, 'sit-read']], [230, ['juggle']], [280, [NAP, 'doze']], [350, ['knocks-on-the-glass', 'knock', 'ask-me']]],
    morning: [[40, ['leans', 'lean', 'folded']], [58, ['tidies-his-name-sign', 'cuff']], [75, ['a-good-stretch', 'stretch']], [120, ['coffee', BOOK]], [200, ['bless-you', 'watch']], [280, [NAP, 'doze']], [350, ['knocks-on-the-glass', 'knock', 'ask-me']]],
    evening: [[40, ['leans', 'lean', 'folded']], [70, ['a-glass-of-tea', 'yawn']], [110, ['a-good-stretch', 'yawn']], [135, [BOOK, 'sit-read']], [230, ['bless-you', 'whistle']], [280, [NAP, 'doze']], [350, ['knocks-on-the-glass', 'knock', 'ask-me']]],
    night: [[40, ['leans', 'lean', 'folded']], [70, ['yawn', 'a-glass-of-tea']], [120, [NAP, 'doze']], [270, ['bless-you', 'sneeze']], [350, ['knocks-on-the-glass', 'knock', 'ask-me']]],
  };
  // The faces of the six sheets 399 to 404, in the order in which they were drawn.
  const FACES = ['smile', 'curious', 'talk', 'wow', 'glad', 'laugh', 'serious', 'content'];
  // The rows of his pictures where the edge of a card is, or the edge of the screen: 1406 is under his soles.
  const FLOOR = 1406, SEAT = 964, CLIMB = 657, HANG = -20, BELLY = 1400, WALL = { left: 85, right: 960 };

  const CONTROL = 'a[href],button,select,summary,input,textarea,[role=button]', SCENE = 'canvas,input[type=range]';
  const TEXT = 'input:not([type=range],[type=checkbox],[type=radio],[type=button],[type=submit]),textarea,[contenteditable=true]';
  const partsOf = chain => chain.split('>').map(part => part.split('*')[0]);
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

  function watch(host, amr, { free, load, lean, may = () => true, season = () => '', games, props: tools }) {
    const off = new AbortController(), timers = {}, now = () => performance.now(), page = location.pathname.replace(/\.html$|\/$/g, '');
    const later = (name, ms, action) => { clearTimeout(timers[name]); timers[name] = setTimeout(action, ms); };
    const on = (target, types, action, capture = false) => { for (const type of types.split(' ')) target.addEventListener(type, action, { signal: off.signal, passive: true, capture }); };
    const box = () => host.getBoundingClientRect();
    // Where a place of his pictures is on the screen, and how large one of their pixels is there. These are the numbers of VIEW in
    // Js/amr-parts.js.
    const frame = () => host.querySelector('.amr-figure').getBoundingClientRect();
    const spot = (x, y, { left, top, height } = frame()) => [left + (x + 90) * height / 1446, top + (y + 12) * height / 1446];
    // What he knows from the visits before, and this visit: the sections he has remarked on, how long the visitor stayed in each,
    // what he did last, where he stood on the page before and from which corner that counts, where the visitor has put him, and whether
    // he left it on his skateboard.
    const visitor = recall('localStorage', 'amr-visitor-v1', { day: '', days: 0, played: [] });
    const visit = recall('sessionStorage', 'amr-visit-v1', { seen: [], liked: {}, played: visitor.played, at: 0, left: false, home: [0, 0], homeLeft: [0, 0], rides: '', doors: true, ends: [], halves: [], walks: 0 });
    const save = () => keep('sessionStorage', 'amr-visit-v1', visit);
    // For the next visit, once he has greeted this visitor.
    const remember = () => { if (visit.greeted) keep('localStorage', 'amr-visitor-v1', { day: visitor.day, days: visitor.days, played: visit.played }); };
    // On a page that is read from right to left his corner is on the left, where the lines end. INWARD: from there to the middle.
    const LEFT = RTL, HOME = 'home' + (LEFT ? 'Left' : ''), INWARD = LEFT ? 1 : -1;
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
      const works = host.classList.contains('amr-works') || host.classList.contains('amr-passes'); // there a click goes through him to the button, see Css/ask-amr.css
      if (works) host.style.pointerEvents = 'auto';
      const over = document.elementFromPoint(...middle(box()));
      if (works) host.style.pointerEvents = '';
      return host.contains(over) ? null : over || document.body;
    }
    // Whoever has stopped for a few seconds only has the cursor there. field: the one it may be.
    let typedAt = -Infinity;
    const typing = field => now() - typedAt < 4000 && document.activeElement !== field && !!document.activeElement?.matches?.(TEXT);
    // Turned to the side he only stands there, so he has time for a remark.
    const isTurned = name => SIDEWAYS.has(name);

    // mine: what he does now. rest: what belongs to it and comes afterwards. until: whether it goes on until the visitor does something.
    let mine = null, quietSince = -Infinity, movedAt = -Infinity, held = false, game = null;
    // He stays in the main pose of what he does, for as long as he points or sleeps.
    const freeze = on => { if (on !== held) amr.hold(held = on); };
    const isSeated = () => !!perch && perch.kind !== 'stands' && perch.kind !== 'waits';
    const busy = () => !!(led || game || trip || isSeated() || amr.playing && mine?.level > PASTIME);
    // Plays one of these reactions, unless something more important is going on. field: where the visitor types, if it is about that.
    // from: the thing or the place that gives him something to catch.
    function act(level, names, field, from) {
      const time = now(), age = mine ? time - mine.at : Infinity, pause = level === REMARK ? 1500 - 1100 * lively() : ASIDE[side]?.includes(names[0]) ? 1200 : isTurned(names[0]) ? 7000 : 20000;
      if (game || mine?.name === RIDE && grip) return false;                                // he plays with the visitor
      if (isSeated() && level <= POINT) return false;        // who sits there in peace only gets up for an answer
      if (level < POINT && (led || amr.playing && !(level === REMARK && isTurned(amr.playing)) || time - movedAt < 250 || time - pressedAt < 900 || time - quietSince < pause)) return false;
      // He points at the next thing when the best part of his last answer is over.
      const over = level === POINT && mine?.level === ANSWER && age > 480 && mine.name !== 'walk' && !HELPS.has(mine.name);
      if (amr.playing && !over && level < (mine?.level || FLIGHT)) return false;
      if (!free() || level < FLIGHT && typing(field) || cover()) return false;
      // One answer may be seen before the next one comes.
      if (level === mine?.level && age < 230) { later('next', 230 - age, () => act(level, names, field, from)); return true; }
      const name = pick(names, from, level);
      if (!name) return false;
      if (level > POINT) lower(true);
      start(level, name, field, from);
      return true;
    }
    // Resolves to true at the end, or to false if something else came first. stays: he does it where he sits, on the edge of a card.
    // skip: how much of it he leaves out at the beginning, from 0 to 1.
    function start(level, name, field, from, stays, skip) {
      const catches = from && name.startsWith('catch');
      if (catches) see(...middle(from.getBoundingClientRect()));
      const place = !stays && level < FLIGHT && props?.stage(name, from, roomAt(from, level)) || null;
      if (place?.el) { props.about(from); place.thing = from; bring(partsOf(name)); }
      else if (isSeated() && !stays) getUp();
      letGo();
      if (HELPS.has(mine?.name)) amr.fly();
      host.classList.remove('amr-outside');
      freeze(level === POINT);
      clearTimeout(timers.next);
      visit.played = [...visit.played.filter(old => old !== name), name].slice(-400);
      save();
      if (!place?.el) props?.about(from);
      onThing = place?.el || null;
      const wait = place?.el ? goesTo(place) : 0, played = wait > 40 ? new Promise(done => {
        const own = mine = { name: partsOf(name)[0], level, rest: [], at: now(), x: was.x, y: was.y };
        later('there', wait, () => done(mine === own && run(level, name, field, skip)));
      }) : run(level, name, field, skip);
      if (place?.el) { const own = perch; played.then(() => { if (perch === own && !pressing) lingers(); }); }
      if (catches) toss(from, host.querySelector('.amr-figure'));
      return played;
    }
    let onThing = null;                                      // the button or the card of the page that he has in his hands
    // Where the screen ends beside him he steps aside a little, so that all of him is seen, and what he holds as well.
    let beside_ = 0;
    function stepAside(name) {
      if (onThing) name = '';                               // there he stands exactly where the button is
      const reach = name && (props?.film === name ? props.reach(name) : window.AmrParts.room(name)), most = props?.film === name && name ? 120 : 34, { left, width } = box(), size = width / host.offsetWidth, unit = host.offsetHeight / 1446;
      const x = (left + width / 2) / size, over = reach ? Math.max(0, x + (reach[1] - 513) * unit - document.documentElement.clientWidth / size) : 0, under = reach && !over ? Math.max(0, 4 - x - (reach[0] - 513) * unit) : 0;
      const next = Math.round(Math.min(most, under) - Math.min(most, over));
      if (Math.abs(next - beside_) > 40) amr.nudge('leap', 34);
      if (next !== beside_) host.style.setProperty('--amr-aside', (beside_ = next) + 'px');
    }
    // One part after the other.
    function run(level, chain, field, skip = 0) {
      const [first, ...rest] = chain.split('>'), [name, often] = first.split('*'), until = often === '';
      const own = mine = { name, level, rest, until, at: now(), x: was.x, y: was.y };
      clearTimeout(timers.until);
      if (until) later('until', name === 'high-five-offer' ? 9000 : 50000, goOn);
      if (name === 'high-five-offer') bring(['high-five-hit']);
      if (name === RIDE && onThing) { props.show(name, onThing); mounts(); return new Promise(() => {}); }           // until dismounts()
      // These go on until the visitor is done.
      props?.show(name, onThing);
      stepAside(name);
      const goesOn = until || level >= FLIGHT || HELPS.has(name) || name === 'sits' || name === 'type' && field;
      return amr.play(name, goesOn ? Infinity : often > '' ? Number(often) : rest.length && rest[0] !== name + '-back' ? 0 : 1, skip).then(ended => {
        if (mine === own) {
          if (ended && own.rest.length) return run(level, own.rest.join('>'), field);
          mine = null;
          stepAside('');
          if (ended) ends(name);
        }
        if (level < FLIGHT && !LANDS.has(name)) quietSince = now();
        if (ended && level < FLIGHT && FLIES.has(name)) start(REMARK, 'land');           // from a short flight of his own as well
        return ended;
      });
    }
    // The visitor does something, or he has done it for long enough.
    function goOn() {
      const own = mine;
      if (!own?.until) return;
      clearTimeout(timers.until);
      if (own.rest.length) return run(own.level, own.rest.join('>'), undefined, wayBack(own.name, own.rest[0]));
      mine = null;
      amr.rest();
    }
    // Whoever has only begun to sit down doesn't have to get up from the seat: the film that leads back begins where he is.
    const wayBack = (name, next) => next === name + '-back' ? 1 - (amr.share ?? 1) : 0;
    // Ends what goes on until the visitor is done.
    function done(...names) {
      if (!names.includes(mine?.name)) return;
      mine = null;
      amr.fly();
      amr.rest();
    }
    // Among these, the one he has not done for the longest time comes first. What was drawn as a whole movement comes more often than
    // what is a single picture.
    const isReady = chain => partsOf(chain).every(window.AmrParts.ready);
    function due(chains) {
      const since = chain => visit.played.indexOf(chain) - (window.AmrParts.drawn(partsOf(chain)[0]) ? 9 : 0);
      return chains.filter(chain => partsOf(chain).every(name => may(name) && window.AmrParts?.has(name))).sort((a, b) => since(a) - since(b));
    }
    // If its pictures are still on their way, the next one has to do.
    // from: the thing it is about. What he would do with it has to be possible there, see stage() in Js/amr-props.js. Until that file is
    // here he does nothing that needs a thing.
    function pick(chains, from, level = ANSWER) {
      const fits = chain => props ? props.stage(chain, from, roomAt(from, level)) !== false : !partsOf(chain).some(name => window.AmrParts.things(name));
      const all = due(chains), next = all.findIndex(chain => isReady(chain) && fits(chain));
      const missing = all.slice(0, next < 0 ? all.length : next).filter(chain => !isReady(chain)).slice(0, next < 0 ? 2 : 1);
      if (missing.length) bring(missing.flatMap(partsOf));
      return all[next];
    }
    // Near a thing of the page he may hide a few words. While somebody only reads he hides none.
    const roomAt = (thing, level) => ({ near: isAt(thing), most: level === PASTIME ? 0 : .16 });
    // The visitor may want this soon, so its pictures are there in time. On a slow line they only come when they are needed.
    function ahead(chains, many = 1) {
      if (/2g|3g/.test(navigator.connection?.effectiveType)) return;
      const missing = due(chains || []).slice(0, many).filter(chain => !isReady(chain));
      if (missing.length) bring(missing.flatMap(partsOf));
    }

    // A row of eight drawings follows the pointer, the speed of the page or the tilt of the phone, forwards and back. led: which one.
    // Everything he wants to do himself goes before that.
    let led = '', letting = false;
    function lead(name, to, soft = 90) {
      if (led !== name) {
        if (!free() || game || perch && !(atWork() && onThing) || trip || leaving || amr.playing && (mine?.level ?? ANSWER) > PASTIME && mine?.name !== 'lean-in' || mine && STAYS.has(mine.name) || cover()) return false;
        if (!window.AmrParts.ready(name)) { bring([name]); return false; }
        if (amr.playing) { mine = null; amr.rest(); }
        led = name;
        stepAside(name);
        amr.fly(name, 0);
      }
      letting = false;
      clearTimeout(timers.release);
      amr.follow(name, to, soft);
      return true;
    }
    // Back to the first drawing, or on to the last one, and then he stands on his own feet again.
    function release(ms = 320, to = 0) {
      if (!led || letting) return;
      letting = true;
      amr.follow(led, to, ms * .3);
      later('release', ms, letGo);
    }
    function letGo() {
      if (!led) return;
      led = '';
      letting = false;
      clearTimeout(timers.release);
      amr.fly();
      stepAside('');
    }
    // He looks at something and shows what he thinks of it, see FACES.
    let nextFace = 0;
    function face(x, y, mood, level = PASTIME) {
      if (now() < nextFace) return false;
      const [hx, hy] = amr.place('head') || middle(box()), dx = x - hx, dy = y - hy;
      const way = Math.abs(dy) > Math.abs(dx) * 1.1 ? dy < 0 ? 'up' : 'down' : (Math.abs(dx) > innerWidth * .34 ? 'far-' : 'half-') + (dx < 0 ? 'left' : 'right');
      if (!act(level, [`face-${way}-${FACES.indexOf(mood) + 1}`])) return false;
      nextFace = now() + 9000;
      return true;
    }
    const answer = (names, field, from) => act(ANSWER, names, field, from);
    // The page says itself what has happened, which is more than the words on a button can tell.
    let toldAt = -Infinity;
    function told(names, from) {
      toldAt = now();
      stir(.15);
      return answer(names, document.activeElement, from);          // also while somebody types there, because it is about that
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
    let at = Number.parseFloat(host.style.getPropertyValue('--amr-shift')) || 0, goal = at, home = visit[HOME], lift = Number.parseFloat(host.style.getPropertyValue('--amr-lift')) || 0, outside = 0, asked = null;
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
    // Home to his corner he also goes backwards like a dancer, every second time.
    function gait(far, to) {
      const long = Math.abs(far), dances = to === 0 && !LEFT && far > 90 && long < 460 && (visit.dances = !visit.dances);
      if (dances) bring(['moonwalk-home']);
      if (long > 520) bring(['pushes-the-skateboard-' + (far < 0 ? 'left' : 'right')]);
      // Now and then he takes something along, or he goes on tiptoe like on a rope.
      const way = far < 0 ? 'left' : 'right', walks = !dances && long > 60 && long < 460 && { 2: ['carries-the-button-' + way, 'carry'], 4: ['walks-the-underline-' + way, 'line'], 6: far > 0 && ['tows-the-bar-to-the-' + way, 'tow'] }[visit.walks = (visit.walks + 1) % 7];
      if (walks) { bring([walks[0]]); if (window.AmrParts.ready(walks[0])) { props?.show(walks[0]); return { gait: walks[1] }; } }
      return { runs: long > 150, board: long > 520, gait: dances && window.AmrParts.ready('moonwalk-home') ? 'moonwalk' : '' };
    }
    // He walks there, and the button moves along with him. Where he can't walk, or when something else comes first, he hops.
    // name: what moves, if it is not the button. how: see amr.walk() in Js/amr-parts.js.
    // up: how high he stands there. On the way he gets there little by little.
    async function go(to, { name, from = at, up = lift, ...how } = gait(to - at, to)) {
      const far = to - from, side = far < 0 ? 'left' : 'right';
      if (!amr.walks(far) && !how.gait && !(how.board && window.AmrParts.ready('skate'))) {
        bring(['steps-' + side]);
        if (!name && up !== lift) { host.classList.add('amr-hops'); put(up, '--amr-lift'); }
        return hop(to, name);
      }
      if (perch) getUp();
      letGo();
      const own = mine = { name: 'walk', level: ANSWER, at: now(), rest: [] };
      if (!name) goal = to;
      host.classList.remove('amr-hops');
      const size = name ? 1 : box().width / host.offsetWidth;       // while the visitor reads on a phone he is smaller, and so are his steps
      if (how.runs) bring(['runs']);
      if (!name && far * INWARD > 0) bring([LEFT ? 'steps-left' : 'steps-right']);               // for the way back
      const low = lift;
      const arrived = await amr.walk(far / size, gone => { put(from + gone * size, name); if (up !== low) put(low + (up - low) * clamp(gone * size / far, 0, 1), '--amr-lift'); }, how);
      if (mine === own) mine = null;
      if (!arrived && (name || goal === to && mine?.name !== 'walk')) {
        if (up !== lift) { host.classList.add('amr-hops'); put(up, '--amr-lift'); }
        hop(name ? 0 : to, name);
      }
      return arrived;
    }
    // To another height he hops, and when it is far he walks up or down there.
    function rises(to, up) {
      const far = to - at;
      if (!amr.playing && Math.abs(far) > 90 && Math.abs(up - lift) < Math.abs(far) * (leaps ? .1 : .6)) { leaps = false; return go(to, { ...gait(far, to), up }); }
      if (leaps) {                                         // home from a button of the page, in one large leap
        leaps = false;
        host.style.setProperty('--amr-hop-ms', '520ms');
        later('hopped', 700, () => { if (!atWork()) host.style.removeProperty('--amr-hop-ms'); });
      }
      host.classList.add('amr-hops');
      put(up, '--amr-lift');
      return hop(to);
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
      const rolling = visit.rides === 'board', door = visit.rides === 'door';
      visit.rides = '';
      if (door && await bring(['comes-out-of-the-door']) && window.AmrParts.ready('comes-out-of-the-door')) return start(ANSWER, 'comes-out-of-the-door');
      const r = box(), out = middle(r)[0] < innerWidth / 2 ? -r.right - r.width * .12 : innerWidth - r.left + r.width * .12;      // from the side he is nearer to
      await bring(rolling ? ['skate'] : [out > 0 ? 'steps-left' : 'steps-right', 'heads']);
      put(out, '--amr-walk');
      host.classList.remove('amr-outside');
      return go(0, { name: '--amr-walk', from: out, board: rolling, rolling });
    }
    // To another page of this site he rides along with the visitor, and only his name stays. Css/ask-amr.css lets him roll on until he
    // is out of the picture. Without his skateboard he walks there, together with his name.
    // Every second time he leaves through a door, and on the next page he comes out of it.
    const DOOR = -1;
    let leaving = 0;
    function stayHere() {               // it was no other page after all
      const far = leaving;
      leaving = 0;
      host.classList.remove('amr-rides');
      if (far === DOOR) { put(0, '--amr-walk'); start(ANSWER, 'comes-out-of-the-door'); }
      else if (far) go(0, { name: '--amr-walk', from: -far, board: true });
      else makeRoom();
    }
    function leave(link, e) {
      if (!link.href || link.target && link.target !== '_self' || link.hasAttribute('download') || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return false;
      const to = new URL(link.href);
      if (to.origin !== location.origin || to.pathname === location.pathname || /\.(?!html)\w+$/.test(to.pathname)) return false;
      if (leaving) return true;                             // a second click, and he is on his way already
      if (!free() || trip || cover()) return false;
      const room = box().left - at + goal - 12;
      if (room < 96) return false;
      if (link.hreflang && isReady('draws-the-page-across')) {              // the same page in the other language
        leaving = DOOR;
        start(CARRIED, 'draws-the-page-across');
      } else if (visit.doors && window.AmrParts.ready('leaves-through-the-door')) {
        leaving = DOOR;
        start(CARRIED, 'leaves-through-the-door');
      } else if (window.AmrParts.ready('skate')) {
        leaving = Math.min(420, room);
        host.classList.add('amr-rides');
        go(-leaving, { name: '--amr-walk', from: 0, board: true, leaving: true }).then(arrived => {
          if (!arrived && leaving > 0) { leaving = 0; host.classList.remove('amr-rides'); }              // something else came first
        });
      } else go(goal - 96, {});
      visit.doors = !visit.doors;
      later('return', 6000, stayHere);
      return true;
    }
    on(window, 'pagehide', () => { Object.assign(visit, { rides: !leaving ? '' : leaving === DOOR ? 'door' : 'board', at: Math.round(atWork() ? fits(asked || home)[0] : at), left: LEFT, [HOME]: home }); save(); remember(); });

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
      if (trip || perch || game || leaving) return;
      if (!free() || cover()) return later('room', 1500, makeRoom);              // such as while the chat is open
      if (amr.playing === 'walk' || /^(?:leans-on-the|loses-the|hops-down|hangs-from)/.test(mine?.name)) return later('room', 250, makeRoom);
      const [x, y] = fits(asked || home), { left, right } = box();
      const next = [0, 96, 192, ...x * INWARD > 96 ? [-96, -192] : []].map(far => x + far * INWARD)
        .find(to => (LEFT ? right - at + to < innerWidth - 12 : left - at + to > 12) && !hides(host, [to, y], .3)) ?? x;
      nameAt([next, y]);
      if (y !== lift) return rises(next, y);
      if (next === goal && next === at) return;
      return amr.playing ? hop(next) : go(next, gait(next - at, next));
    }

    // ---------------------------------------------------------------- at the buttons of the page

    // Js/amr-props.js says where he has to stand, so that the button of the page is where it was drawn. He hops there, does what he wants
    // to do, waits a moment, and goes home. Meanwhile he belongs to the page like somebody who sits on a card, see perch. kind is 'works'
    // while he has the button in his hands, and nothing smaller interrupts that, and 'waits' afterwards.
    let props = null, leaps = false, nextVisit = 0, nextRound = now() + 30000, heldAt = -Infinity;
    const visited = new WeakSet(), askedFor = new WeakMap();
    const atWork = () => !!perch && (perch.kind === 'works' || perch.kind === 'waits'), isAt = thing => atWork() && perch.thing === thing;
    // Returns how long it takes until he is there.
    function goesTo({ el, x, y, size, fixed, thing }) {
      const [x0, y0] = props.stand(), dx = x - x0, dy = y - y0, far = Math.hypot(dx, dy), under = atWork() ? perch.under : perch ? leavePerch() : lift;
      if (atWork() && (!fixed) !== host.classList.contains('amr-pinned')) unpin();
      perch = { kind: 'works', card: el, thing, since: now(), under, top: y - el.getBoundingClientRect().top };
      clearTimeout(timers.leave);
      stepAside('');
      come(0);
      host.classList.remove('amr-gathers');
      host.classList.remove('amr-passes');
      host.classList.add('amr-works');
      if (!fixed) pin();
      const ms = far < 14 ? 0 : Math.round(clamp(300 + far * .22, 320, 520));
      host.style.setProperty('--amr-hop-ms', ms + 'ms');
      host.classList.add('amr-hops');
      host.style.setProperty('--amr-size', size.toFixed(3));
      put(at + dx);
      put(lift + dy, '--amr-lift');
      goal = at;
      if (!ms) return 0;
      amr.fly();
      if (amr.playing) amr.rest();
      if (Math.abs(dx) > 14 && window.AmrParts.ready('steps-' + (dx < 0 ? 'left' : 'right'))) amr.fly('hop-' + (dx < 0 ? 'left' : 'right'), 0, ms + 60); else amr.nudge('leap', 64);
      return ms - 40;
    }
    function lingers(ms = 1900) {
      if (!perch || perch.kind !== 'works') return;
      perch.kind = 'waits';
      perch.since = now();
      if (!led) amr.fly();                                   // such as the pose on a slider
      later('leave', ms, function off() {
        if (perch?.kind !== 'waits') return;
        if (under === perch.thing && !under.matches(':hover')) under = null;                    // the page has moved on under the pointer
        if (under === perch.thing && now() - perch.since < 7000 || amr.playing && mine?.level > PASTIME || !free()) return later('leave', 600, off);
        goesHome();
      });
    }
    function goesHome() {
      if (!atWork()) return;
      leavePerch();
      nextVisit = now() + 6000;
      if (amr.playing && mine?.until) { mine = null; amr.rest(); }
      leaps = true;
      makeRoom();
    }
    // The visitor thinks about a button, so he comes and waits there. From one button to the next one he comes along at once.
    function comesAlong(thing) {
      if (!props || under !== thing || !thing.matches(':hover') || game || trip || leaving || typing() || isAt(thing) || pressed === thing && now() - pressedAt < 6000) return;
      const again = () => later('along', 240, () => comesAlong(thing));
      if (!slows() || now() - movedAt < 250 || !free() || cover() || perch && !atWork() || perch?.kind === 'works' && !mine?.until || mine?.level === ANSWER && amr.playing && !atWork()) return again();
      const [x, y] = middle(thing.getBoundingClientRect()), [x0, y0] = props.stand(), far = Math.hypot(x - x0, y - y0), close = atWork() && far < 420;
      if (!close && (now() < nextVisit || visited.has(thing) || far > 1300)) return;
      // Whether a movement fits there is only known when its pictures are here. So he asks for three of them at most, and then he stays where he is.
      const asks = askedFor.get(thing) || new Set(), film = chain => partsOf(chain)[0].replace(/-[1-8]$/, '');
      askedFor.set(thing, asks);
      const names = due(props.waits(thing)).filter(chain => isReady(chain) ? props.stage(chain, thing)?.el : asks.has(film(chain)) || asks.size < 3 && asks.add(film(chain))), name = pick(names, thing);
      if (!name) return names.some(chain => !isReady(chain)) && again();          // its pictures are on their way
      if (!props.stage(name, thing)?.el) return;
      visited.add(thing);
      nextVisit = now() + 9000;
      lower(true);
      start(ANSWER, name, undefined, thing);
      ahead(props.press(thing, wordsOf(thing)), 3);
    }
    // He stands on the knob of a slider and goes with it, leaning into the way it goes, until it is let go. At the end of it he nearly
    // falls off.
    function mounts() {
      mine = { name: RIDE, level: ANSWER, rest: [], at: now(), x: was.x, y: was.y };
      if (perch) perch.kind = 'works';
      clearTimeout(timers.leave);
      amr.rest();
      amr.fly(RIDE, .5);
    }
    function dismounts() {
      if (mine?.name !== RIDE) return;
      done(RIDE);
      lingers();
    }
    function rides(field, share) {
      const [x] = props.knob(field), dx = x - props.stand()[0], end = 'the-slider-hits-the-end';
      host.classList.remove('amr-hops');
      put(at + dx);
      if (!grip) later('ridden', 900, dismounts);            // with the keys
      if (mine?.name === end) return;
      if ((share <= .001 || share >= .999) && isReady(end)) return start(ANSWER, end, undefined, field);
      if (mine?.name !== RIDE) mounts();
      amr.follow(RIDE, clamp(.5 + dx / 30, 0, 1), 140);
      later('rides', 260, () => { if (mine?.name === RIDE) amr.follow(RIDE, .5, 200); });
    }
    // The pointer has left the button at which he leans.
    function leftAlone(thing) {
      if (!isAt(thing) || under === thing) return;
      if (mine?.until || mine?.level === PASTIME) { mine = null; amr.rest(); }
      else if (mine && (amr.playing || grip || now() - mine.at < 700)) return later('alone', 200, () => leftAlone(thing));          // first he ends what he has begun
      lingers(500);
      if (perch?.kind === 'waits') later('leave', 700, goesHome);
    }
    // Now and then he looks after the buttons by himself, while the visitor reads.
    function makesRounds() {
      const seen = el => { const { width, height, top, bottom } = el.getBoundingClientRect(); return width > 24 && height > 24 && top > innerHeight * .12 && bottom < innerHeight * .96; };
      const all = [...document.querySelectorAll('main a,main button,main summary,#app a,#app button,#app img')].filter(el => !visited.has(el) && el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false && seen(el)).sort(() => Math.random() - .5).slice(0, 7);
      ahead(props.VISITS, 2);
      for (const el of all) if (act(PASTIME, el.matches('img') ? props.LOOKS_AT : props.VISITS, undefined, el)) { if (atWork()) visited.add(el); return true; }
      return false;
    }
    // After some movements he stands somewhere else than at the beginning. There he stays, or it would look as if somebody pulled him back.
    function ends(name) {
      if (!props || !window.AmrParts.things(name) || trip || leaving || game) return;
      const [a, b] = [amr.place('left-foot'), amr.place('right-foot')], size = a?.[2] * host.offsetWidth / box().width;
      if (!a || !b) return;
      const [x, y] = middle(host.getBoundingClientRect()), dx = (a[0] + b[0]) / 2 - x, [left_, right] = limits(), low = Math.max(a[1], b[1]) - props.stand()[1];
      const far = Math.abs(dx) > 55 * a[2] ? dx : 0, deep = low > 240 * a[2] && lift + low < 0 ? low : 0;
      if (!far && !deep || at + far < left_ || at + far > right) return;
      host.classList.remove('amr-hops');
      put(at + far);
      if (deep) put(lift + deep, '--amr-lift');
      amr.shift(-far / a[2], -deep / a[2]);
      goal = at;
      if (!perch) later('room', 1500, makeRoom);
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
      game?.stop();
      letGo();
      leavePerch();
      for (const timer of 'next until land room stay title hover look cover back wobble sit hop swing elbow home along alone there'.split(' ')) clearTimeout(timers[timer]);
      const from = [clientX, clientY, trip ? trip.to[0] : at, trip ? trip.to[1] : lift], running = !!trip, raised = pointerType === 'touch' ? 44 : RAISED;
      trip = { from, raised, room: limits(), to: [from[2], from[3] - raised], x: at + outside, y: lift, vx: trip?.vx || 0, vy: trip?.vy || 0, time: now(), fast: 0, calm: 0, put: 0, grips: 0 };
      if (outside) put(0, '--amr-walk');
      asked = null;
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
      bring(['lifted', 'whee-right', 'sits', 'climbs-onto-the-edge', 'hangs-from-the-edge']);
      amr.fly();
      amr.swing(0);
      // At first he holds on to the pointer with both hands, and the higher he is lifted the more he hangs from it.
      hangs(...running ? [] : ['holds-on-to-your-finger'], 'lifted', 'carried');
      if (mine?.name === 'holds-on-to-your-finger') { trip.grips = now(); amr.fly(mine.name, 0); }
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
        if (t.grips) {
          const held = Math.max((time - t.grips) / 420, Math.hypot(t.x - t.from[2], t.y - t.from[3]) / 60);
          if (held < 1.1) amr.follow('holds-on-to-your-finger', Math.min(1, held), 45);
          else { t.grips = 0; amr.fly(); hangs('hangs', 'carried'); }
          return requestAnimationFrame(moves);
        }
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
      if (perch) getUp();
      asked = null;
      const [x0, y0] = fits(home), next = x || y ? fits([(Number.isFinite(goal) ? goal : x0) + x, y0 + y]).map(Math.round) : [0, 0];
      visit[HOME] = home = next;
      save();
      later('room', 900, () => nameAt(home));
      stir(.1);
      if (next[1] === lift) go(next[0]);
      else rises(...next);
      return true;
    }

    // ---------------------------------------------------------------- on the cards of the page

    // Where the visitor puts him just over the edge of a card or a picture, he sits down on it and swings his legs. Where the edge is at
    // the height of his chest he climbs up and stands on it, and under a card he hangs from its lower edge. There he belongs to the page
    // and moves along with it, until the card leaves the screen or there is something to do.
    // perch: kind: 'sits', 'climbs', 'stands', 'lies' or 'hangs'. card: what it is. since: when that began. under: where he stands again
    // when he comes down. row: the row of his pictures where the edge is.
    let perch = null;
    const ROWS = { sits: SEAT, climbs: CLIMB, stands: FLOOR, lies: BELLY, hangs: HANG };
    function sit() {
      if (trip || perch || game || leaving || !lift || !free() || cover()) return;
      if (amr.playing && !LANDS.has(amr.playing)) return later('sit', 500, sit);
      // Near the pointer he is larger. The places are those without that, and he will grow from his seat.
      const r = frame(), { bottom, width } = box(), size = host.offsetWidth / width, row = y => bottom - (bottom - spot(0, y, r)[1]) * size;
      const x = middle(r)[0], seat = row(SEAT), soles = row(FLOOR), chest = row(CLIMB - 110), hands = row(HANG), unit = r.height * size / 1446;
      const cards = y => document.elementsFromPoint(x, y).filter(el => !host.contains(el) && !el.contains(host)).map(el => [el, el.getBoundingClientRect()]).filter(([el, { width, height }]) => width > r.width * .8 && height > 24 && hasEdge(el));
      const under = cards(soles).find(([, { top }]) => top > chest && top < soles + 4), over = !under && hands > 12 && cards(hands - 8).find(([, { bottom }]) => Math.abs(bottom - hands) < 15);
      if (over) return settleOn('hangs', over[0], over[1].bottom - hands);
      if (!under) return;
      const [card, { top }] = under, climbs = top < seat - 12;
      if (!climbs) return settleOn('sits', card, top - seat);
      // Up there he needs room for all of him.
      const down = top - row(CLIMB);
      if (lift + down - (FLOOR - CLIMB) * unit > limits()[2]) settleOn('climbs', card, down);
    }
    const EDGES = { sits: 'sits', climbs: 'climbs-onto-the-edge*0', lies: 'lies-on-the-edge*', hangs: 'hangs-from-the-edge*' };
    function settleOn(kind, card, down) {
      const chain = EDGES[kind];
      if (!isReady(chain)) { bring(partsOf(chain)); return later('sit', 700, sit); }
      if (lift + down > 0 || hides(host, [at, lift + down], .3)) return;
      const own = perch = { kind, card, since: now(), under: lift };
      pin();
      host.classList.remove('amr-gathers');
      host.classList.add('amr-hops');
      setSeat(kind);
      put(lift + down, '--amr-lift');
      start(REMARK, chain, undefined, undefined, true).then(ended => {
        if (perch !== own || own.kind !== kind) return;
        if (kind === 'climbs' && ended) standUp(CLIMB);
        else if (!ended && !mine) getUp();                  // a finger on him, and that is what he answers
        else comeDown();
      });
      if (kind === 'hangs') later('until', 9000, comeDown);
    }
    // The row that stays where it is while he grows near the pointer.
    const setSeat = kind => host.style.setProperty('--amr-seat', (host.offsetHeight * (ROWS[kind] + 12) / 1446).toFixed(1) + 'px');
    // Another row of his pictures is at the edge from now on, and nothing is seen of that.
    function edgeAt(from, to) {
      host.classList.remove('amr-hops');
      put(lift + (from - to) * host.offsetHeight / 1446, '--amr-lift');
      amr.shift(0, to - from);
    }
    // He stands on the card, and there he can do everything. After a while he sits down.
    function standUp(from) {
      edgeAt(from, FLOOR);
      Object.assign(perch, { kind: 'stands', since: now() });
      setSeat('stands');
      later('swing', 900, () => { if (perch?.kind === 'stands' && !amr.playing && isReady('nearly-falls-off-the-line')) start(REMARK, 'nearly-falls-off-the-line', undefined, undefined, true); });
      bring(['nearly-falls-off-the-line']);
      later('sit', 5200, function down() {
        if (perch?.kind !== 'stands') return;
        if (!free() || amr.playing || !window.AmrParts.ready('sits')) return later('sit', 900, down);
        const own = perch;
        own.kind = 'sits';
        own.since = now();
        host.classList.add('amr-hops');
        setSeat('sits');
        put(lift + (FLOOR - SEAT) * host.offsetHeight / 1446, '--amr-lift');
        start(REMARK, 'sits', undefined, undefined, true).then(() => { if (perch === own && own.kind === 'sits') getUp(); });
      });
    }
    // Who sits there for a while gets comfortable, if the card is wide enough.
    function lieDown() {
      if (perch?.kind !== 'sits' || now() - perch.since < 24000 || !free()) return;
      const own = perch, card = own.card.getBoundingClientRect(), r = frame();
      if (!isReady(EDGES.lies)) return bring(partsOf(EDGES.lies));
      if (card.left > spot(20, 0, r)[0] || card.right < spot(930, 0, r)[0]) return;
      own.kind = 'lies';
      edgeAt(SEAT, BELLY);
      setSeat('lies');
      start(REMARK, EDGES.lies, undefined, undefined, true).then(() => { if (perch === own) standUp(BELLY); });
    }
    // He belongs to the page now: it takes him along by itself, as smoothly as everything else on it. Nothing is seen of that.
    function pin() {
      if (host.classList.contains('amr-pinned')) return;
      for (const way of host.getAnimations?.() || []) way.finish();
      const { left, top } = box();
      host.classList.remove('amr-hops');
      host.classList.add('amr-pinned');
      const r = box();
      host.style.setProperty('--amr-page-x', (left - r.left).toFixed(1) + 'px');
      host.style.setProperty('--amr-page-y', (top - r.top).toFixed(1) + 'px');
      box();                                                 // this is where he is now, and from here he hops on
    }
    function unpin() {
      if (!host.classList.contains('amr-pinned')) return;
      for (const way of host.getAnimations?.() || []) way.finish();
      const { top } = box();
      host.classList.remove('amr-pinned', 'amr-hops');
      for (const name of ['--amr-page-x', '--amr-page-y']) host.style.removeProperty(name);
      put(lift + top - box().top, '--amr-lift');
    }
    function leavePerch() {
      if (!perch) return;
      const { under } = perch;
      perch = null;
      onThing = null;
      for (const timer of 'swing until sit leave there'.split(' ')) clearTimeout(timers[timer]);
      if (host.classList.contains('amr-works')) {
        props?.clear();
        host.classList.remove('amr-works');
        host.classList.add('amr-passes');                               // on his way home he flies over other buttons
        later('passes', 620, () => host.classList.remove('amr-passes'));
        for (const name of ['--amr-size', '--amr-hop-ms']) host.style.removeProperty(name);
      }
      unpin();
      host.style.removeProperty('--amr-seat');
      return under;
    }
    // Down to where the visitor has put him, for something else. stays: he goes somewhere else from here.
    function getUp(stays) {
      const works = atWork(), under = leavePerch();
      amr.fly();
      if (Object.values(EDGES).some(chain => partsOf(chain).includes(amr.playing))) { mine = null; amr.rest(); }
      if (stays) return;
      box();
      host.classList.add('amr-hops');
      if (works) {                                            // from a button he goes home
        const [x, y] = fits(asked || home);
        put(goal = x);
        put(y, '--amr-lift');
        return later('room', 1200, makeRoom);
      }
      put(fits([0, under])[1], '--amr-lift');
      later('sit', 3000, sit);
    }
    // He lets go, or he sees it coming and hops down: the card leaves the screen.
    function comeDown() {
      if (!perch) return;
      if (atWork()) { getUp(); if (amr.playing) { mine = null; amr.rest(); } return; }
      const { kind } = perch, hangs = kind === 'hangs', name = hangs ? 'hangs-from-the-edge-back' : 'hops-down';
      if (!window.AmrParts.ready(name)) { getUp(); start(ANSWER, window.AmrParts.ready('gets-up') ? 'gets-up' : 'nod'); return; }
      const under = leavePerch();
      amr.fly();
      if (!hangs) edgeAt(ROWS[kind], CLIMB);
      start(ANSWER, name);
      // Nobody sees how he lets go when most of him has left the screen, so he is back at once.
      const { top, bottom, height } = box(), away = bottom < height * .4 || top > innerHeight - height * .4;
      later('hop', away ? 0 : hangs ? 520 : 400, () => {
        if (trip || perch) return;
        host.classList.add('amr-hops');
        put(fits([0, under])[1], '--amr-lift');
      });
    }
    // The page moves, and he with it. The faster it is, the more his legs swing.
    function along() {
      if (atWork()) {
        const { top, bottom } = perch.card.getBoundingClientRect(), [, y] = props.stand();
        if (!perch.card.isConnected || Math.abs(speed) > 3.2 || y < innerHeight * .1 || y > innerHeight + 30 || bottom < 0 || top > innerHeight || now() - perch.since > 700 && Math.abs(y - top - perch.top) > 24) comeDown();
        return;
      }
      const r = box(), { card, kind } = perch, fast = Math.abs(speed), edge = card.getBoundingClientRect(), high = kind === 'hangs' ? edge.bottom : edge.top;
      const lost = !card.isConnected || Math.abs(spot(0, ROWS[kind])[1] - high) > 26 && now() - perch.since > 700;
      if (lost || fast > 2.8 || r.top < -r.height * .1 || high > innerHeight - 6 || kind === 'hangs' && high < 4) return comeDown();
      if (kind !== 'sits' || !window.AmrParts.ready('legs-swing') || now() - perch.since < 500) return;
      if (!perch.swings) { perch.swings = true; amr.fly('legs-swing', 0); }
      amr.follow('legs-swing', Math.min(1, fast / 1.5), 130);
      later('swing', 150, () => {
        amr.follow('legs-swing', 0, 190);
        later('swing', 520, () => { if (perch) { perch.swings = false; amr.fly(); } });
      });
    }
    // Can one see where it begins?
    function hasEdge(el) {
      if (/^(?:img|picture|video|canvas|iframe)$/i.test(el.tagName)) return true;
      const { backgroundColor, backgroundImage, borderTopWidth, boxShadow } = getComputedStyle(el);
      return backgroundImage !== 'none' || boxShadow !== 'none' || Number.parseFloat(borderTopWidth) > 0 || !/^transparent$|, 0\)$/.test(backgroundColor);
    }

    // ---------------------------------------------------------------- the page moves

    // He feels the page as wind. At a normal speed it blows him up a little on the way down, and presses him down on the way up. Where
    // it rushes past, something carries him, and when that goes on he runs. When the page stops he lands, or he has to brake, and after
    // a run he needs a rest. A page that slows down will stop soon, so he goes on with what he does for as long as he can.
    // flight: which one it is, how fast the page has to be for it (0, 1 or 2), and since when he does it and is off his feet.
    let y = scrollY, speed = 0, way = 0, began = 0, headed = 0, flight = null, nextFlight = 0, aloft = false, rushed = -Infinity, rising = 0;
    // At a slow speed, as in reading, he stands in the wind, and the faster the page moves the stronger it is.
    const WINDS = ['stands-in-the-wind', 'wind-from-above'];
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
      if (Math.abs(speed) > 2.4) rushed = time;
      if (Math.abs(way) > .3) asked = null;
      if (atWork()) later('gone', 260, () => { if (atWork() && under === perch.thing && !under.matches(':hover')) { under = null; leftAlone(perch.thing); } });
      else if (perch) bring(['legs-swing', 'hops-down']);
      if (perch) return along();
      if (!aloft) { aloft = true; bring(['wind', 'air', 'runs', ...WINDS, FLIGHTS[0][0][0], ...DOWN]); }
      if (!free()) return;
      clearTimeout(timers.hover);
      clearTimeout(timers.title);
      const windy = !flight && gap <= 200 && Math.abs(speed) > .04 && Math.abs(speed) < .8 && lead(WINDS[+(speed < 0)], Math.min(1, Math.abs(speed) / .72), 130);
      if (!windy && WINDS.includes(led)) release();
      amr.ride(windy ? 0 : speed);
      if (gap > 200 || time - headed > 90) { headed = time; const [x] = middle(box()); see(x + (x < innerWidth / 2 ? 240 : -240), innerHeight + lift + (step < 0 ? -600 : 240));        // he looks the way the page goes
        if (step > 0 && !visit.ends.includes(page) && scrollY + innerHeight * 2.5 > document.documentElement.scrollHeight) ahead([ARRIVES]);
      }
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
      if (!flight && next < 2 && time - began < 150 && fast > rising * 1.15) { rising = fast; return; }            // it still gets faster
      // The book and the umbrella take off from the floor, so whoever is in the air already takes something else.
      const name = pick(FLIGHTS[next][+up].filter(name => !flight || !TAKE_OFF.has(name)));
      nextFlight = time + 260;
      if (next === 1) ahead(FLIGHTS[1][+up]);
      if (name && act(FLIGHT, [name])) flight = { name, up, fast: next, slow: 0, off: flight?.off ?? time, ran: flight?.ran || next === 2 };
    }
    function land() {
      const { name = '', off = now(), ran } = flight || {}, tired = ran || now() - off > 6000;
      amr.ride(0);
      flight = null;
      rising = 0;
      if (WINDS.includes(led)) release(460);
      later('title', 150, glimpse);
      const settle = () => {
        later('stay', 200, stay);
        later('room', 130, async () => {
          const walked = await makeRoom();
          if (walked === false) return;
          if (walked) later('stay', 120, stay);
          const end = scrollY + innerHeight > document.documentElement.scrollHeight - 4;
          if (tired) answer(['phew']);
          else if (end && !visit.ends.includes(page) && now() > 8000) { if (answer([ARRIVES, 'steps-back-to-see-it-all', 'bow-hand-on-heart', 'thanks'])) { visit.ends.push(page); save(); } }
          else if (name && scrollY < 2) answer(['takes-the-lift-up', 'jumps-for-real', 'cheer', 'jump', 'ta-da']);
          else if (!visit.halves.includes(page) && scrollY > (document.documentElement.scrollHeight - innerHeight) * .55 && now() > 20000 && act(REMARK, ['measures-what-is-left'])) { visit.halves.push(page); save(); }
        });
      };
      // Whoever ducked only has to stand up again. After a run, or when the page stops while he slides down a rope, he stumbles. Anything
      // else may interrupt his landing.
      // From a book or an umbrella that has hardly taken off he only jumps down.
      const film = window.AmrParts.drawn(name), back = name + '-back', skip = wayBack(name, back), how = name && name !== 'duck' && mine?.level === FLIGHT && (film && window.AmrParts.has(back) && skip < .6 ? back : pick(ran || now() - rushed < 260 && film ? STOPS : DOWN));
      if (how) start(REMARK, how, undefined, undefined, false, how === back ? skip : 0).then(ended => { if (ended || !flight) settle(); });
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
      if (r && r.top < innerHeight * .6 && r.bottom > innerHeight * .4 && (presented = act(REMARK, [INVITES[middle(r)[0] < middle(box())[0] ? 'left' : 'right'], 'present']))) return;
      if (!topic || visit.seen.includes(topic)) return;
      // What he does here he does only once, so its pictures are worth a short wait. Where the visitor only passes, nothing is loaded.
      const stays = [...LEFT && topic === 'me' ? ['reads-from-right-to-left*2', 'coin-and-cog'] : [], ...TOPICS[topic].stays], since = now() - topicSince;
      if (free() && since > 180) ahead(stays);
      if (since < 180 || since < 1600 && !due(stays).slice(0, 1).every(isReady) || !act(REMARK, stays)) { if (free()) later('stay', 220, stay); return; }       // as soon as he may
      visit.seen.push(topic);
      save();
    }
    // Where the page comes to rest he looks at the title of what is there now.
    function glimpse() {
      const r = [...inside].at(-1)?.querySelector('h1,h2,h3')?.getBoundingClientRect();
      if (!r?.width || r.top <= 0 || r.bottom >= innerHeight || !free()) return;
      const [x, y] = middle(r);
      see(x, y);
      if (visit.seen.includes(topic)) face(x, y, 'curious');
    }
    // Something large is on its way, and he looks what the time is. Once for each, because whoever reads there has seen it then.
    // loading: all that are on their way. awaited: the one he waits for.
    const loading = new Set(), waited = new Set();
    let awaited = null;
    const inView = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
    on(document, 'amr:loading', e => { loading.add(e.target); later('load', 900, waits); });
    on(document, 'amr:loaded', e => { loading.delete(e.target); waits(); });
    function waits() {
      for (const figure of loading) if (figure.hidden) loading.delete(figure);
      if (awaited && !(loading.has(awaited) && inView(awaited))) { awaited = null; done(...LOADS); }
      const next = !awaited && [...loading].find(figure => !waited.has(figure) && inView(figure));
      if (next && act(REMARK, LOADS.map(name => name + '*'))) waited.add(awaited = next);
      if (loading.size) later('load', 900, waits);
    }
    on(document, 'amr:scene', e => { scene = e.target; later('stay', 320, stay); });
    function interest() {
      const [name, much] = Object.entries(visit.liked).filter(([name]) => TOPICS[name]).sort((a, b) => b[1] - a[1])[0] || ['', 0];
      return much > 8 ? name : '';
    }

    // ---------------------------------------------------------------- the pointer

    let nextFar = 0, last = null, turned = 0, nextFright = 0, near = 0, was = { x: 0, y: 0, time: 0 }, swift = 0, nextClose = 0;
    // enters: when and from which side the pointer has come over him. clock: the hour of the clock he reaches for.
    let expects = false, enters = null, nextNudge = 0, nextSpin = 0, nextCatch = 0, nextLimbo = 0, nextElbow = 0, clock = 0, clockAt = 0;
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
      if (grip || e.pointerType === 'touch' || e.buttons) { active(e); return drag(e); }
      const x = e.clientX, y = e.clientY, time = now(), over = e.target.closest?.(CONTROL + ',canvas');
      if (last?.x === x && last.y === y) return;            // the page moved, not the pointer
      swift += (Math.hypot(x - was.x, y - was.y) / Math.max(time - was.time, 4) - swift) * .5;
      was = { x, y, time };
      active(e);
      if (game) return;
      look(x, y);
      hover(host.contains(over) ? null : over, x, y);
      if (!free()) return;
      const r = box(), aside = Math.max(r.left - x, 0, x - r.right), above = r.top - y, far = Math.hypot(aside, Math.max(above, 0, y - r.bottom)), link = over && over !== host;
      // It comes to him, and what they may do together is loaded in time.
      if (far < 220 && !expects) { expects = true; bring(['bends-to-the-pointer', 'hair-stroked']); later('expects', 1200, function closer() { if (last?.far < 220) bring(['nudged-from-the-left', 'spins-round', 'limbo', 'tries-to-catch-left']); else later('expects', 1200, closer); }); }
      const plays = last && playsWith(x, y, r, aside, above, far, link, time);
      if (!plays) {
        come(link ? 0 : clamp(1 - far / 110, 0, 1));
        beside(far > 0 && far < 70 && !over);
      }
      // A book of the shelf turns with the pointer, and so does he on his plate.
      const book = !plays && props && !atWork() ? e.target.closest?.(TURNS) : null, page = book?.getBoundingClientRect();
      if (page) { bring([PLATE]); if (isReady(PLATE) && lead(PLATE, clamp((x - page.left) / page.width, 0, 1), 140)) { props.show(PLATE); later('plate', 1500, () => { if (led === PLATE) release(360, .5); }); } } else if (led === PLATE) release(360, .5);
      stands(x < r.left - r.width ? 'left' : x > r.right + r.width ? 'right' : '');
      if (last) {
        const dx = x - last.x, dy = y - last.y, way = Math.hypot(dx, dy), ms = time - last.time;
        if (far > 0 && far < 40 && last.far > 90 && ms < 60 && way / ms > 3.5 && time > nextFright) later('fright', 70, () => { if (now() > nextFright && !enters && answer(['startle'])) nextFright = now() + 60000; });
        // Following a pointer that goes round and round makes him dizzy. At first he reaches for it.
        if (way < 5 && ms < 400) return;
        const course = Math.atan2(dy, dx), turn = last.course == null || ms > 400 ? 0 : Math.atan2(Math.sin(course - last.course), Math.cos(course - last.course));
        turned = ms > 400 || turn * turned < 0 && Math.abs(turn) > .6 ? 0 : turned + turn;
        if (Math.abs(turned) > 19 && answer(['dizzy'])) turned = 0;
        else if (Math.abs(turned) > 5 && far < 240 && !link) reach(x, y, time);
        last = { x, y, far, time, course };
      } else last = { x, y, far, time };
    });
    // What the pointer does right beside him, above him and with him. True while he follows it.
    function playsWith(x, y, r, aside, above, far, link, time) {
      const dx = x - last.x, ms = time - last.time, quick = Math.abs(dx) / Math.max(ms, 4), inside = !far, height = -above / r.height;
      // It pokes at his shoulder, or it sweeps across him so quickly that he spins like a revolving door.
      if (inside && last.far && ms < 80 && quick > 1.2 && height > .15 && height < .75) enters = { time, right: dx > 0 };
      else if (!inside && enters) {
        const { right, time: since } = enters;
        enters = null;
        clearTimeout(timers.nudge);
        if (time - since < 340 && time > nextSpin && (x > r.right) === right && answer([right ? 'spins-round' : 'spins-round-back'])) nextSpin = time + 6000;
      }
      if (enters?.time === time && time > nextNudge) later('nudge', 130, () => { if (enters && answer([enters.right ? 'nudged-from-the-left' : 'nudged-from-the-right'])) nextNudge = now() + 9000; });
      if (link) { if (!WINDS.includes(led) && led !== PLATE) release(); return false; }
      // It strokes over his hair, from one side to the other.
      const [hx, hy, size] = amr.place('head') || [];
      const strokes = led === 'hair-stroked' ? Math.hypot(x - hx, y - hy) < 380 * size && y < hy + 40 * size : inside && swift < 1.4 && Math.abs(dx) > 1 && amr.partAt(x, y) === 'hair';
      if (strokes) {
        if (lead('hair-stroked', clamp(.36 + (x - hx) / size / 480, 0, .72), 80)) { later('stroke', 900, () => release(420, 1)); return true; }
      } else if (led === 'hair-stroked') release(420, 1);
      // Above his head it is a bar, and he goes under it.
      if (above > 0 && above < 58 && !aside && swift < .9 && (led === 'limbo' || time > nextLimbo)) {
        bring(['limbo']);
        if (lead('limbo', (1 - above / 58) * .58, 120)) { nextLimbo = time + 12000; return true; }
      } else if (led === 'limbo') release(520, above > 0 || inside ? 0 : 1);
      // It comes near slowly from the left, and he bends down to look at it. Where it stays, he leans on it.
      if (x < r.left && aside < 130 && height > .05 && height < 1 && swift < .8) {
        if (aside < 90) ahead(['leans-on-the-pointer*>loses-the-pointer']);
        if (lead('bends-to-the-pointer', clamp(1.08 - aside / 120, 0, 1), 130)) {
          later('elbow', 2600, elbow);
          return true;
        }
      } else if (led === 'bends-to-the-pointer') release(380);
      // It passes quickly close by, and he tries to catch it.
      if (aside && far < 130 && swift > 1.5 && time > nextCatch && height > -.3 && height < .9) {
        const side = x < r.left ? 'left' : 'right', name = 'tries-to-catch-' + side;
        if (act(REMARK, [name])) {
          nextCatch = time + 24000;
          bring(['caught-it']);
          later('caught', 760, () => { if (mine?.name === name && now() - was.time > 260 && Math.abs(was.x - middle(box())[0]) < 190) answer(['caught-it']); });
        }
      }
      return false;
    }
    // He stands so that his elbow is right on the pointer, and when it goes away there is nothing to lean on.
    function elbow() {
      const chain = 'leans-on-the-pointer*>loses-the-pointer';
      if (led !== 'bends-to-the-pointer' || now() < nextElbow || now() - was.time < 1500) return;
      if (!isReady(chain)) return bring(partsOf(chain));
      const [ex, ey] = spot(15, 668), size = host.offsetWidth / box().width, dx = (was.x - ex) * size, next = fits([at + dx, lift + (was.y - ey) * size]);
      if (Math.abs(dx) > 90 || Math.abs(was.y - ey) > 46 || Math.abs(next[0] - at - dx) > 4) return;
      nextElbow = now() + 40000;
      const low = lift;
      host.classList.add('amr-hops');
      put(next[0]);
      put(next[1], '--amr-lift');
      goal = next[0];
      start(REMARK, chain).then(function back() {
        if (mine?.name === 'loses-the-pointer') return later('room', 200, back);
        if (!trip && !perch && lift === next[1]) { host.classList.add('amr-hops'); put(low, '--amr-lift'); }
        later('room', 60, makeRoom);
      });
    }
    // The pointer goes round him, and he reaches for it like the hand of a clock.
    function reach(x, y, time) {
      const [cx, cy] = spot(513, 520), hour = (Math.round(Math.atan2(x - cx, cy - y) / (Math.PI / 4)) + 8) % 8 + 1, name = 'reaches-for-the-pointer-' + hour;
      if (hour === clock && mine?.name === name || time - clockAt < 110) return;
      if (!window.AmrParts.ready(name)) return bring([name]);
      if (game || isSeated() || trip || leaving || mine?.level > ANSWER || typing() || cover()) return;
      clock = hour;
      clockAt = time;
      start(ANSWER, name);
    }
    // He comes closer when the pointer does, but never over the link it is on.
    function come(much) {
      if (atWork()) much = 0;                                 // the button is as large as it is
      if (Math.abs(much - near) < .05 && (much || !near)) return;
      if (!near !== !much) amr.enlarge(much ? 1.28 : 1);
      near = much;
      host.style.setProperty('--amr-near', near.toFixed(2));
    }
    // Who stays right beside him has his full attention.
    let nextFive = 0;
    function beside(so) {
      if (!so) { clearTimeout(timers.close); timers.close = 0; }
      else if (!timers.close) later('close', 420, () => {
        if (now() > nextClose && !amr.playing && !led && answer(['lean-in'])) nextClose = now() + 25000;
        bring(['high-five-offer']);
        if (now() > nextFive) timers.close = setTimeout(function offers() {                   // he stays, so he wants something
          if (act(REMARK, ['high-five-offer*'])) nextFive = now() + 60000;
          else timers.close = setTimeout(offers, 900);
        }, 3200);
      });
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
    // Is this the palm that he holds up? Then it is a high five.
    function claps(x, y) {
      const [px, py, size] = mine?.name === 'high-five-offer' && amr.place('left') || [];
      return px != null && Math.hypot(x - px, y - py) < Math.max(20, 190 * size) && answer(['high-five-hit', 'high-five']);
    }
    let nextBye = 0;
    on(document.documentElement, 'pointerleave', e => {
      hover(null);
      enters = null;
      if (!WINDS.includes(led)) release();
      come(0);
      beside(false);
      stands('');
      if (e.pointerType === 'mouse' && e.clientY <= 0 && now() > nextBye && answer(['goodbye'])) nextBye = now() + 90000;
    });

    // Where the pointer slows down on a link he points at it, and his finger follows while it moves on. Then his arm has a short break.
    // He points at the same link again only after a while.
    let under = null, known = null, finger = false, nextPoint = 0, nextRoom = 0;
    function hover(thing, x, y) {
      if (finger && x != null && !hosting) amr.point(x, y);
      if (thing === under) return;
      under = thing;
      clearTimeout(timers.hover);
      if (finger && !thing) later('lower', 320, lower);
      else clearTimeout(timers.lower);
      if (thing?.href) bring([thing.hreflang ? 'draws-the-page-across' : visit.doors ? 'leaves-through-the-door' : 'skate']);
      if (thing) later('ahead', 60, () => { if (under === thing) { ahead(WANTED.test(wordsOf(thing)) ? [HOST[x < middle(box())[0] ? 'left' : 'right'][0]] : [...kindOf(thing, wordsOf(thing)), ...meaning(wordsOf(thing)) || []].slice(0, 2)); if (props) ahead(props.waits(thing)); } });
      if (thing && thing !== known) later('hover', 40, notice);
      if (thing && props) { later('along', 260, () => comesAlong(thing)); }
      if (thing && !perch && now() > nextRoom && thing.closest(CONTROL)) {
        const a = thing.getBoundingClientRect(), b = box(), [least, most] = limits(), ways = [at - 40 > least && 'left', at + 40 < most && 'right'].filter(Boolean), way = ways.includes(middle(a)[0] < middle(b)[0] ? 'right' : 'left') ? middle(a)[0] < middle(b)[0] ? 'right' : 'left' : ways[0];
        if (way && a.right > b.left - 6 && a.left < b.right + 6 && a.bottom > b.top && a.top < b.bottom && answer(['makes-room-to-the-' + way])) nextRoom = now() + 15000;
      }
      if (atWork() && !isAt(thing)) { const from = perch.thing; later('alone', 700, () => leftAlone(from)); }
    }
    function notice() {
      if (!under) return;
      if (slows() && pointTo(was.x, was.y, under)) { known = under; later('known', 6000, () => { known = null; }); }
      else later('hover', slows() ? 110 : 30, notice);
    }
    // For what is at the very top or at the very bottom of the window he makes himself tall or small at first, but not every time.
    // Like a host at his own door he shows the way to the links that matter most, and later he lets his arms down again.
    let nextStretch = 0, nextHost = 0, hosting = '';
    function pointTo(x, y, thing) {
      if (now() < nextPoint) return false;
      const r = box(), left = x < middle(r)[0], far = !left || now() < nextStretch ? '' : y < innerHeight * .16 ? 'tiptoe' : y > r.bottom - r.height * .2 ? 'look-low' : '';
      const wanted = !!thing && WANTED.test(wordsOf(thing)), hosts = wanted && now() > nextHost && HOST[left ? 'left' : 'right'], best = far ? [far] : hosts || (left && wanted ? ['this-one'] : []);
      const name = best.length && pick(best) || (left ? 'there' : 'show');
      if (!act(POINT, [name])) return false;
      finger = true;
      hosting = window.AmrParts.has(name + '-back') ? name : '';
      if (hosting) { nextHost = now() + 14000; bring([name + '-back']); } else amr.point(x, y);
      later('tired', 7000, () => {
        const until = now() + 4000, mood = thing?.matches?.('canvas') ? 'glad' : 'content';
        lower();
        later('content', 400, function pleased() { if (now() < until && (!under || under === thing) && !face(x, y, mood, REMARK)) later('content', 250, pleased); });
      });
      if (name === far) { nextStretch = now() + 20000; later('reach', 780, () => { if (finger && mine?.name === far) act(POINT, ['there']); }); }
      return true;
    }
    function lower(quickly) {
      if (!finger) return;
      const back = quickly !== true && hosting && mine?.name === hosting && hosting + '-back';
      finger = false;
      hosting = '';
      nextPoint = now() + 240;
      clearTimeout(timers.lower);
      clearTimeout(timers.tired);
      freeze(false);
      if (back) start(REMARK, back, undefined, undefined, false, wayBack(mine.name, back));
      later('finger', 300, () => amr.point());
    }

    // When a scene or the knob of a slider is dragged he helps: he pushes to the left and pulls to the right, and he leans with it.
    // After many rounds he is dizzy.
    let grip = null, pulled = 0;
    on(document, 'pointerover', e => {
      const thing = e.target.closest?.(SCENE + ',video,iframe,figure img');
      if (!thing) return;
      if (thing.matches(SCENE)) bring(['pushes-with-real-steps', 'pulls-with-real-steps']);
      if (e.pointerType === 'mouse' && !thing.matches('input')) later('gaze', 700, () => { if (thing.matches(':hover') && free()) face(...middle(thing.getBoundingClientRect()), thing.matches('canvas') ? 'glad' : !thing.matches('img') ? 'wow' : topicAt(thing) === 'comics' ? 'laugh' : 'smile'); });
    });
    // He feels every press at once. What it means to him comes with the click.
    on(document, 'pointerdown', e => {
      active();
      if (!e.isPrimary) return;
      if (e.target.closest?.(SCENE)) grip = { scene: e.target, x: e.clientX, way: 0, course: 0, since: now(), steps: 0 };
      if (free() && !host.contains(e.target) && e.target.closest?.(CONTROL + ',' + SCENE)) amr.nudge('dip', 1);
      if (e.target.matches?.('input[type=range]')) answer([RIDE, 'focus'], undefined, e.target);
      const thing = e.target.closest?.(CONTROL);
      if (isAt(thing) && !e.button && thing.type !== 'range') { bring(['holds-it-down', 'springs-back-up']); later('holds', 260, () => holdsDown(thing)); }
    });
    // Whoever keeps the finger on a button at which he stands: he holds it down as well, deeper and deeper, until it is let go.
    let pressing = null;
    function holdsDown(thing) {
      if (!isAt(thing) || !free() || !props || !['holds-it-down', 'springs-back-up'].every(isReady) || !props.stage('holds-it-down', thing, { near: true })?.el) return;
      pressing = thing;
      start(ANSWER, 'holds-it-down', undefined, thing);
      later('there', 30, () => { if (pressing === thing) { mine = { name: 'holds-it-down', level: ANSWER, rest: [], at: now(), x: was.x, y: was.y }; amr.rest(); amr.fly('holds-it-down', 0); amr.follow('holds-it-down', 1, 520); } });
    }
    function letsUp() {
      clearTimeout(timers.holds);
      if (!pressing) return;
      const thing = pressing;
      pressing = null;
      heldAt = now();
      amr.fly();
      if (isAt(thing)) start(ANSWER, 'springs-back-up', undefined, thing);
    }
    function drag(e) {
      if (!grip || !e.isPrimary || !free() || onThing && perch?.thing === grip.scene) return;          // on the slider he rides already
      const dx = e.clientX - grip.x, helps = HELPS.has(mine?.name);
      grip.x = e.clientX;
      grip.way += Math.abs(dx);
      grip.course = clamp(grip.course * .9 + dx, -80, 80);
      stir(Math.abs(dx) / 4000);
      see(e.clientX, e.clientY);
      const steers = grip.steers ??= Object.entries(STEERS).find(([at]) => grip.scene?.closest(at))?.[1] || '';
      if (steers && isReady(steers)) { grip.turned = clamp((grip.turned ?? .5) + dx / 520, 0, 1); if (lead(steers, grip.turned, 110)) { props?.show(steers); return pull(dx / 90); } }
      else if (steers) bring([steers]);
      const [name, once, round] = grip.course < 0 ? ['pushes-with-real-steps', 'push', 880] : ['pulls-with-real-steps', 'pull', 960];
      if (grip.way > 24 && Math.abs(grip.course) > 12 && ![name, once].includes(mine?.name) && now() - grip.since > (helps ? 260 : 40) && act(ANSWER, [isReady(name) ? name : once])) grip.since = now();
      // Every step goes with the hand of the visitor, also backwards.
      if (mine?.name === name) { grip.steps = (grip.steps + (grip.course < 0 ? -dx : dx) * 5 + round) % round; amr.fly(name, grip.steps); }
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
      letsUp();
      later('ridden', 700, dismounts);
      if (grip) { clearTimeout(timers.next); done(...HELPS); if (Object.values(STEERS).includes(led)) release(420, .5); }
      grip = null;
      // Wait for a completed tap, so that a swipe never turns his head.
      if (e.type === 'pointerup' && !host.contains(e.target)) look(e.clientX, e.clientY);
      if (way > Math.max(1100, innerWidth * 1.6)) answer(['dizzy', 'phew']);
    });

    // ---------------------------------------------------------------- presses

    let pressed = null, pressedAt = -Infinity, again = 0, over = null, left = false, nextRush = 0, rush = [];
    on(document, 'click', e => {
      if (host.contains(e.target) || game) return;
      if (claps(e.clientX, e.clientY)) return;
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
      // He is there already, so he presses it together with the visitor.
      const does = props && again < 2 ? props.press(thing, wordsOf(thing)) : [];
      if (time - heldAt < 700) return;
      if (isAt(thing) && does.length && time - toldAt > 150 && answer(does, undefined, thing)) return;
      if (time - toldAt < 150 || thing.matches(TEXT + ',select,' + SCENE) || leave(thing, e)) return;
      if (isAt(thing) && again === 3 && answer(['calms-the-button'], undefined, thing)) return;
      if (again > 1) return again === 3 && answer(['wink', 'impressed']) || again === 5 && answer(['count']) || again === 10 && answer(['jumps-for-real', 'laughs-out-loud', 'cheer', 'clap']) || sign();
      if (thing.matches('summary,[aria-expanded]')) {        // the click comes before it opens
        const opens = thing.matches('summary') ? !thing.parentElement.open : thing.getAttribute('aria-expanded') === 'true';
        if (answer(opens ? ['pulls-the-drawer-open', 'unfolds-the-long-strip', 'lifts-the-lid', ...meaning(wordsOf(thing)) || []] : ['pushes-the-drawer-shut', 'folds-it-up-small'], undefined, thing)) return;
        if (thing.matches('summary')) return face(...middle(thing.getBoundingClientRect()), 'talk', ANSWER) || sign();
      }
      const words = wordsOf(thing), names = [...kindOf(thing, words), ...meaning(words) || TOPICS[about]?.press || PLAIN], near = props && does.length && isClose(thing) ? does : [];
      if (!(names.length && answer([...near, ...names], undefined, thing) || near.length && answer(near, undefined, thing))) sign();
      else if (mine?.name === 'crumples-and-throws') paper();
    });
    // What sort of button it is says more than its words: it leads down or up on this page, chooses a year, or is one of several filters.
    function kindOf(thing, words) {
      const place = thing.hash?.length > 1 && thing.pathname === location.pathname && document.getElementById(thing.hash.slice(1));
      if (/^\W*(?:next|later)\b|التالي/i.test(words)) return ['pulls-in-the-card-from-the-right', 'hauls-the-strip-to-the-left*2'];
      if (/^\W*(?:previous|prev|earlier)\b|السابق/i.test(words)) return ['pulls-in-the-card-from-the-left', 'hauls-the-strip-to-the-right*2'];
      if (place) return [place.getBoundingClientRect().top > innerHeight ? 'jumps-down-with-the-arrow' : 'takes-the-lift-up'];
      if (thing.matches('.conf-badge')) return ['puts-up-a-flag'];
      if (thing.matches('button') && /\b(?:19|20)\d\d\b/.test(words)) return ['tears-off-the-calendar', 'puts-up-a-flag'];
      if (props?.inRow(thing)) return ['picks-the-right-one', 'sorts-into-two-piles', 'ticks-off-the-rows'];
      return thing.matches('a[target=_blank]') ? ['gives-the-arrow-a-leg-up'] : [];
    }
    const isClose = thing => { const [x, y] = middle(thing.getBoundingClientRect()), [x0, y0] = props.stand(); return Math.hypot(x - x0, y - y0) < 460; };
    // The crumpled paper lies there for a moment. Whoever flicks it at him has found a game. A finger would only meet it by mistake.
    function paper() {
      if (!matchMedia('(pointer: fine)').matches) return;
      const own = mine;
      later('paper', 720, async () => { const all = mine === own && games && await games(); if (all && !game && free()) play('ball', true); });
    }
    // Whoever clicks twice where nothing is calls him there. After a while he goes home again.
    // asked: where that is.
    on(document, 'dblclick', e => {
      if (game || trip || leaving || !free() || cover() || e.sourceCapabilities?.firesTouchEvents || !matchMedia('(pointer: fine)').matches || host.contains(e.target) || e.target.closest?.(CONTROL + ',' + SCENE + ',iframe,video,dialog,[role=dialog]')) return;
      // A word that lies under the pointer was meant instead. The browser also marks one that is only near.
      const words = document.getSelection();
      if (words?.rangeCount && !words.isCollapsed) {
        if ([...words.getRangeAt(0).getClientRects()].some(r => e.clientX > r.left - 4 && e.clientX < r.right + 4 && e.clientY > r.top - 4 && e.clientY < r.bottom + 4)) return;
        words.removeAllRanges();
      }
      if (perch) getUp(true);
      const { left, bottom, width } = box(), next = fits([at + e.clientX - left - width / 2, lift + e.clientY - bottom]).map(Math.round);
      stir(.2);
      asked = next;
      Promise.resolve(rises(...next)).then(arrived => { if (arrived) answer(['yes-that-worked', 'salute', 'nod']); });
      later('home', 15000, function home_() {
        if (game || trip || perch || leaving) return;
        if (now() - activeAt < 4000 && near || amr.playing && mine?.level > PASTIME) return later('home', 3000, home_);
        asked = null;
        makeRoom();
      });
    });
    // A viewer, a menu or a game was over him, and now it is gone.
    function uncover() {
      if (!free()) return;
      const top = cover();
      if (top) { over = top; return later('cover', 140, uncover); }
      const was_ = over, names = over && Object.entries(AFTER).find(([at]) => over.closest(at))?.[1];
      over = null;
      if (names) told(names); else if (was_ && now() - pressedAt < 1500) answer(FOLDED);
    }
    on(document, 'keyup', () => later('cover', 90, uncover));
    on(document, 'contextmenu', e => { if (!host.contains(e.target)) answer(['hands-you-the-menu', 'doubt']); });

    // What the scenes and tools of the page tell him.
    let short = false;
    on(document, 'amr:career', e => { if (now() - activeAt < 1500) told(ROLES[e.detail] || TOPICS.career.press); });
    on(window, 'amr:book', e => told(e.detail > 2 ? ['signs-the-book', 'this-one-is-for-you', 'love', 'clap'] : ['wink', 'approve', 'nod']));
    // The calculator has a new result with every digit. The pile on his tray grows and shrinks with it, and he only judges the last one.
    // detail: load: the hours that the reviews need, compared with those the team has.
    // Every second time he shows with his hand how high it is.
    const PILES = ['the-pile-to-review', 'this-high'];
    let PILE = PILES[0];
    on(document, 'amr:review', e => {
      if (mine?.name === 'crumples-and-throws') return;       // that was the reset button
      const meant = now() - activeAt < 1500, { spare, load } = e.detail;
      toldAt = now();
      if (meant && !PILES.includes(led)) { bring(PILES); PILE = isReady(PILES[1]) && PILE === PILES[0] ? PILES[1] : PILES[0]; }
      if (meant && window.AmrParts?.ready(PILE)) {
        lower(true);
        if (mine && (mine.level <= POINT || /^(?:listen|focus|type|noted|search|count)$/.test(mine.name))) done(mine.name);
        if (lead(PILE, clamp(load / 1.6, .05, 1), 170)) props?.show(PILE);
      } else bring([PILE]);
      later('sum', led === PILE ? 1500 : 550, () => {
        const was = short;
        short = spare < 0;
        if (meant) told(short ? ['a-hand-says-stop', 'oops', 'hair', 'stop', 'doubt', 'no', 'hot'] : was ? ['phew', 'yes-that-worked'] : ['reads-before-he-signs', 'yes-that-worked', 'impressed', 'approve', 'thumbs', 'snap']);
        else release();
      });
    });
    on(window, 'amr:theme', () => {
      toldAt = now();
      later('theme', 30, () => told(document.documentElement.dataset.amrTheme === 'dark' ? ['pulls-the-light-cord', 'pulls-the-blind-down', 'torch', 'light'] : ['pulls-the-light-cord-back', 'the-blind-flies-up', 'shades', 'shade']));
    });
    on(window, 'amr:scene-open', () => told(['opens-the-curtain', 'cuts-the-ribbon', COME, 'ta-da', 'present', 'wow']));
    // He is glad about a trophy while its message is there. That never interrupts him.
    let nextPrize = 0;
    on(window, 'amr:prize', () => {
      const gone = now() + 3600, prize = () => {
        if (now() < nextPrize || now() > gone) return;
        if (amr.playing || led || pressing || perch?.kind === 'works') later('prize', 300, prize);
        else if (answer(['holds-the-notice>sends-the-notice-off', 'lifts-the-cup', 'yes-that-worked', 'jumps-for-real', 'cheer', 'thumbs', 'clap'], undefined, props ? document.querySelector('.trophy-toast.show') : undefined)) nextPrize = now() + 30000;
      };
      prize();
    });
    on(window, 'offline', () => told(['no-connection*2', 'hair', 'oops', 'sorry']));
    on(window, 'online', () => told(['connected-again', 'approve']));
    // Music and talks, but not the picture of a camera or the voice of a caller.
    const sounds = new Set();
    let nextDance = 0;
    on(document, 'play', e => { if (e.target.muted || e.target.srcObject) return; sounds.add(e.target); told(['dances-on-the-beat*3', 'conducts-the-wave*3', 'you-are-on-air', 'headphones', 'dance', 'hum']); }, true);
    on(document, 'pause ended', e => { if (sounds.delete(e.target) && !sounds.size) told(['thats-a-wrap']); }, true);

    // ---------------------------------------------------------------- the keyboard

    on(window, 'keydown focus', active);
    on(document, 'focusin', e => {
      if (e.target === host || !e.target.matches?.(':focus-visible') || !e.target.closest(CONTROL)) return;
      const [x, y] = middle(e.target.getBoundingClientRect());
      look(x, y);
      if (e.target.matches(TEXT)) later('field', 40, () => {
        // Some fields are there for a moment only, and some come with a press that he has answered already.
        if (document.activeElement === e.target && (pressed === e.target || now() - pressedAt > 700)) { if (props && !e.target.value && answer(['finds-the-empty-field'], e.target, e.target)) return; if (visit.listens = !visit.listens) answer(['listen'], e.target); else if (!face(...middle(e.target.getBoundingClientRect()), 'serious', ANSWER)) answer(['listen'], e.target); }
      });
      else later('hover', 90, () => { if (document.activeElement === e.target) pointTo(...middle(e.target.getBoundingClientRect()), e.target); });
    });
    // From the second letter on he types along, for as long as letters come, but not for more than a few seconds. In a search field he
    // takes his magnifying glass.
    const TYPES = ['type', 'plays-the-field-like-a-piano'], numbers = new WeakMap(), complete = new WeakSet();
    let typist = 0, keys = 0, value = null;
    on(document, 'input focusin', e => { if (e.target.matches?.(TEXT)) typedAt = now(); if (e.type === 'focusin' && e.target.type === 'number') numbers.set(e.target, e.target.valueAsNumber); }, true);
    on(document, 'input', e => {
      const field = e.target;
      stir(.03);
      if (field.type === 'range') {
        const share = field.valueAsNumber / ((field.max || 100) - (field.min || 0));
        if (value?.field === field) pull((share - value.share) * 5);
        value = { field, share };
        if (onThing && perch?.thing === field) return rides(field, share);
        if (props && isReady('this-much-between-his-hands') && lead('this-much-between-his-hands', clamp(share, 0, 1), 120)) { props.show('this-much-between-his-hands'); later('amount', 1100, () => { if (led === 'this-much-between-his-hands') release(); }); return; }
        bring(['this-much-between-his-hands']);
        if (now() - toldAt > 150) sign();
        return;
      }
      if (field.type === 'number' && Number.isFinite(field.valueAsNumber)) {
        const more = field.valueAsNumber - (numbers.get(field) ?? field.valueAsNumber);
        numbers.set(field, field.valueAsNumber);
        if (more && now() - toldAt > 5000 && answer([more > 0 ? 'puts-one-more-on' : 'takes-one-off'], field, field)) return;
      }
      if (!field.matches?.(TEXT) || !free()) return;
      see(...middle(field.getBoundingClientRect()));
      later('typed', 850, () => { typist = keys = 0; done(...TYPES); });
      if (props && field.type !== 'number' && /^delete/.test(e.inputType) && mine?.name !== 'rubs-it-out' && answer(['rubs-it-out*2'], field, field)) return;
      if (field.form && !complete.has(field.form) && field.form.querySelectorAll('input,textarea').length > 1 && [...field.form.elements].every(one => one.value !== '' || !one.matches(TEXT)) && field.form.checkValidity?.()) { complete.add(field.form); if (answer(['puts-in-the-last-piece'], field)) return; }
      if (mine?.name === 'type') { amr.nudge('tap', 1); if (now() - typist > 9000) done('type'); return; }
      if (++keys > 1 && !typist && field === document.activeElement && now() - toldAt > 150 && answer([...props ? ['plays-the-field-like-a-piano*'] : [], field.matches(SEARCH) ? 'search' : window.AmrParts.ready('type') ? 'type' : 'noted'], field, field)) typist = now();
    });
    on(document, 'change', e => { if (e.target.matches?.('select')) answer([...e.target.selectedOptions[0]?.text.match(/^(?:19|20)\d\d$/) ? ['tears-off-the-calendar'] : [], 'sifts-the-list*2', 'two-ways', 'search', 'salute', 'approve'], undefined, e.target); });
    on(document, 'submit', e => later('submit', 80, () => answer(['puts-his-stamp-on-it', 'off-goes-the-letter', ...e.target.querySelector?.('[type=email]') ? ['mail'] : ['turns-the-hourglass', 'rubs', 'good-luck', 'salute']], undefined, e.submitter || e.target.querySelector?.('button,[type=submit]'))));
    on(document, 'invalid', () => { if (now() - toldAt > 300) told(['oops', 'hair', 'doubt']); }, true);          // one event for every field with a mistake
    // What is copied flies to him as well.
    on(document, 'copy', () => {
      const words = document.getSelection(), from = words?.rangeCount && !words.isCollapsed && words.getRangeAt(0);
      if (from && now() - toldAt > 150) answer([PAPER, 'catch'], undefined, from);
    });
    let nextSelect = 0;
    on(document, 'selectionchange', () => {
      const words = document.getSelection();
      if (!words?.rangeCount || words.isCollapsed) return clearTimeout(timers.select);
      later('select', 220, () => {
        const r = words.rangeCount && !words.isCollapsed && words.getRangeAt(0).getBoundingClientRect();
        if (!r?.width || now() < nextSelect || typing()) return;
        nextSelect = now() + 15000;
        if (!act(REMARK, [middle(r)[0] < middle(box())[0] ? 'draws-the-underline-left' : 'draws-the-underline-right'])) pointTo(...middle(r));
      });
    });

    // ---------------------------------------------------------------- time goes by

    let activeAt = now(), pastime = 0, nextAlong = now() + 45000, wide = innerWidth, across = innerWidth, nextWobble = 0, calledFor = false;
    function active(e) {
      activeAt = now();
      pastime = 0;
      if (!calledFor) {                 // somebody is here, so it is time for his other pictures
        calledFor = true;
        load();
        bring(['quick', 'looks', 'things', 'calm']);
        later('more', 1200, () => bring(['pose', 'skate']));
        later('props', 1500, async function handles() {
          const all = await tools?.();
          if (off.signal.aborted) return;
          if (all) props ||= all.watch(host, amr); else if (tools) later('props', 20000, handles);
        });
        later('most', 3500, () => bring(['shifts-his-weight', 'leans-on-it-like-a-counter', 'polishes-the-button', 'presses-with-both-hands', 'rings-for-service', ...FLIGHTS[0][0].slice(0, 1), ...WINDS, ...DOWN]));
      }
      if (mine?.name === 'doze') answer(['caught']);
      else if (mine?.name === 'sit-read') amr.rest();
      else if (mine?.until && !STAYS.has(mine.name) && !(e?.type === 'pointermove' && Math.hypot(e.clientX - mine.x, e.clientY - mine.y) < 8)) goOn();
    }
    // At the edge of the screen he leans against it, and afterwards he goes back to his place.
    function leans() {
      const r = box(), right = middle(r)[0] > innerWidth / 2, name = `leans-on-the-${right ? 'right' : 'left'}-edge`, chain = `${name}*>${name}-back`;
      const far = (right ? document.documentElement.clientWidth : 0) - spot(WALL[right ? 'right' : 'left'], 0)[0];
      if (Math.abs(far) > 70 || at !== goal || visit.played.at(-1) === chain) return false;
      if (!isReady(chain)) { bring(partsOf(chain)); return false; }
      if (!free() || busy() || perch || amr.playing || cover()) return false;
      go(at + far, {}).then(arrived => { if (arrived) start(PASTIME, chain).then(() => later('room', 300, makeRoom)); });
      return true;
    }
    // When nobody moves for a while, he finds something to do. When somebody reads for a while, he reads along.
    function tick() {
      later('tick', 5000, tick);
      if (document.hidden || game) return;
      const time = now(), still = (time - activeAt) / 1000, hour = new Date().getHours(), night = hour >= 21 || hour < 6;
      if (still < 60) like(topic, 5);
      if (!free()) return;
      if (perch) return atWork() ? undefined : lieDown();
      if (props && time > nextRound && still > 4 && still < 50 && time - pressedAt > 12000 && !typing() && makesRounds()) { nextRound = time + 38000; return; }
      for (const sound of sounds) if (sound.paused || !sound.isConnected) sounds.delete(sound);
      if (sounds.size && time > nextDance && act(REMARK, ['dances-on-the-beat*3', 'conducts-the-wave*3', 'hum', 'dance'])) { nextDance = time + 25000; return; }
      stay();
      if (side && still < 8 && time - sideSince > 8000 && time > nextTurn && act(PASTIME, TURNED[side])) nextTurn = time + 45000;
      if (time > nextAlong && still < 25 && time - pressedAt > 25000 && lively() < .6 && act(PASTIME, [LEFT ? 'reads-from-right-to-left*2' : BOOK, 'folded', 'behind', 'lean', 'joined', 'shh', 'read-along'])) nextAlong = time + 60000;
      const list = PASTIMES[night ? 'night' : hour < 11 ? 'morning' : hour < 18 ? 'day' : 'evening'], [after, names] = list[pastime] || [Infinity];
      if (still > after - 12 && names) ahead(names[0] === 'leans' ? [`leans-on-the-${middle(box())[0] > innerWidth / 2 ? 'right' : 'left'}-edge`] : names);
      if (still < after) { if (still > 9) act(PASTIME, CALM); return; }
      if (!(names[0] === 'leans' && time - quietSince > 20000 && leans()) && !act(PASTIME, names)) return;
      pastime++;
      if (mine?.name === 'doze') { freeze(true); later('nap', 40000, () => freeze(false)); }
    }
    on(window, 'resize', () => {
      // On a phone the address bar comes and goes. The page doesn't move with it, and neither does who sits on it.
      if (perch && innerWidth !== across) comeDown();
      across = innerWidth;
      later('room', 180, makeRoom);
      if (Math.abs(innerWidth - wide) < 80) return;
      wide = innerWidth;
      if (now() < nextWobble || !matchMedia('(pointer: fine)').matches) return;
      nextWobble = now() + 20000;
      later('wobble', 70, () => answer(['balance']));
    });
    let hiddenAt = 0;
    on(document, 'visibilitychange', () => {
      if (document.hidden) { hiddenAt = now(); save(); remember(); game?.stop(); bring(['knocks-on-the-glass']); return; }
      const away = now() - hiddenAt;
      activeAt = now();
      if (away > 5000) later('back', 90, () => answer(left && pressed && /spotify|podcast|listen/i.test(wordsOf(pressed)) ? ['thats-a-wrap', 'headphones'] : left ? ['opens-his-arms', 'welcome-back', 'ta-da', 'peekaboo', 'hello'] : ['knocks-on-the-glass', 'peekaboo', 'ta-da', 'welcome-back']));
      left = false;
    });

    // Back on a page that the browser had kept: other pages have added to the memory since then.
    on(window, 'pageshow', e => {
      if (!e.persisted) return;
      Object.assign(visit, recall('sessionStorage', 'amr-visit-v1', visit), { at: 0, [HOME]: home, rides: '' });
      later('return', 700, stayHere);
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
      if (!visit.greeted) await Promise.race([bring([visitor.days > 1 && visitor.day !== day ? 'opens-his-arms' : 'greets-you']), new Promise(done => later('hurry', 700, done))]);
      if (visit.greeted) {
        // He goes on with what this page is about, or shows what time it is.
        const fresh = PAGES[page] && !visit.seen.includes(PAGES[page]);
        if (answer(fresh ? TOPICS[PAGES[page]].stays : hour < 6 || hour >= 21 ? ['yawn', 'nod', 'wink'] : hour < 10 ? ['coffee', 'greets-you', 'salute', 'nod'] : ['salute', 'nod', 'wink']) && fresh) visit.seen.push(PAGES[page]);
        return;
      }
      // Whoever has come on several days is an old friend.
      const returns = visitor.day && visitor.day !== day;
      visit.greeted = answer(returns ? visitor.days > 1 ? ['opens-his-arms', 'welcome-back'] : ['welcome-back', 'ta-da', 'greets-you'] : ['greets-you', 'hello']);
      if (!visit.greeted) return again();
      save();
      if (visitor.day !== day) visitor.days++;
      visitor.day = day;
      remember();
      const holiday = season() || window._holidayEngine?.detect?.()?.name || '', evening = hour >= 18 || hour < 3;
      const festive = holiday === 'ramadan' ? evening ? ['lights-the-lantern>ramadan-kareem', 'lantern'] : ['ramadan-kareem', 'lantern'] : holiday === 'eid-fitr' ? ['biscuits-for-the-feast', 'lantern'] : /eid/.test(holiday) ? ['lantern']
        : ['1-1', '12-31'].includes(today) || /new-year|christmas/i.test(holiday) ? ['celebrate'] : null;
      if (festive) { bring(partsOf(festive[0])); later('festive', 5500, () => answer(festive)); }
    }

    let tipped = 0;
    later('tick', 5000, tick);
    later('weather', 14000, weather);
    later('room', 5000, makeRoom);
    bring([LEFT ? 'steps-right' : 'steps-left', 'heads']);          // from his corner he can only go to one side
    // ---------------------------------------------------------------- games

    // Js/amr-games.js has them: 'ball', 'padel' and 'light'. It moves him with these tools, and until the game is over he does nothing
    // else. toy: the paper that he has thrown away lies there, and it is a game as soon as somebody takes it.
    let toy = null;
    async function play(kind, waits = false) {
      const all = await games?.();
      if (!all || game || !free() || trip || leaving || !waits && cover()) return false;
      toy?.stop();
      const own = all.play(kind, {
        host, amr, spot, box, waits, bring, free, left: LEFT, isReady: chain => window.AmrParts.has(partsOf(chain)[0]) && isReady(chain), fits,
        get place() { return [at, lift]; },
        put([x, y]) { if (x != null) put(x); if (y != null) put(y, '--amr-lift'); },
        play: chain => start(CARRIED, chain),
        hold: freeze,
        rest() { mine = null; amr.rest(); },
        // share() is told how much of the way he has gone.
        walk(to, how, share) {
          if (!host.offsetWidth) return Promise.resolve(false);
          const from = at, size = box().width / host.offsetWidth, far = to - from;
          letGo();
          goal = NaN;                       // where he stops, he stays
          const own = mine = { name: 'walk', level: CARRIED, at: now(), rest: [] };
          freeze(false);
          host.classList.remove('amr-hops', 'amr-gathers');
          bring(['steps-' + (far < 0 ? 'left' : 'right')]);
          return amr.walk(far / size, gone => { put(from + gone * size); share?.(far ? clamp(gone * size / far, 0, 1) : 1); }, how).then(arrived => { if (mine === own) mine = null; return arrived; });
        },
        // Where the pointer was last, for a game that begins without a movement of it.
        get pointer() { return was.time ? { x: was.x, y: was.y, at: was.time } : null; },
        // From here on he belongs to the game.
        begin() {
          asked = toy = null;
          game = own;
          if (perch) getUp();
          lower(true);
          letGo();
          for (const timer of 'next until land room stay title hover look back wobble hop elbow home pull nudge caught content gaze sit ahead along alone there'.split(' ')) clearTimeout(timers[timer]);
          freeze(false);
          lean(0, 0);
          come(0);
          host.classList.remove('amr-hops', 'amr-gathers');
          if (amr.playing) { mine = null; amr.fly(); amr.rest(); }
        },
        over() {
          if (toy === own) toy = null;
          if (game !== own) return;
          game = null;
          mine = null;
          freeze(false);
          amr.fly();
          amr.rest();
          goal = at;
          later('room', 700, makeRoom);
        },
      });
      if (waits) toy = own;
      own.start();
      return true;
    }

    return {
      welcome, answer, interest, carry, follow, drop, step, claps, play,
      get busy() { return busy(); },
      get plays() { return !!game; },
      // How the phone is held, from -1 to 1. When it is tilted far enough the floor tips, and he slides. He has enough of it after a
      // while. True while he does.
      tips(x) {
        const much = (Math.abs(x) - .4) / .5, time = now();
        if (Math.abs(x) < .3) tipped = 0;
        if (much > 0 && (!tipped || time - tipped < 5200) && lead('slides-' + (x < 0 ? 'left' : 'right'), Math.min(1, much), 150)) { tipped ||= time; return true; }
        if (/^slides/.test(led)) release(480);
        return false;
      },
      stop() {
        off.abort();
        game?.stop();
        toy?.stop();
        leavePerch();
        props?.stop();
        props = null;
        if (trip?.put) stood(trip.to);
        trip = null;
        sections?.disconnect();
        for (const timer of Object.values(timers)) clearTimeout(timer);
        freeze(false);
        lean(0, 0);
        host.classList.remove('amr-outside', 'amr-hops', 'amr-gathers', 'amr-carried', 'amr-works', 'amr-passes');
        for (const name of ['--amr-near', '--amr-walk', '--amr-seat', '--amr-aside', '--amr-size', '--amr-hop-ms']) host.style.removeProperty(name);
        put(home[0]);
        put(home[1], '--amr-lift');
        save();
        remember();
      },
    };
  }

  window.AmrMind = Object.freeze({ watch, toss, meaning, partsOf, TOPICS, PAGES, MEANINGS, ROLES, AFTER, PLAIN, FLIGHTS, TURNED, ASIDE, HOST, PASTIMES, CALM, FACES });
})();
