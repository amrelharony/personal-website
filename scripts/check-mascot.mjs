import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { getEventListeners } from "node:events";
import { createContext, runInContext, runInNewContext } from "node:vm";

const file = (path) => new URL("../" + path, import.meta.url);
const read = (path) => readFileSync(file(path), "utf8");
const script = read("Js/amr-sprite.js"), mind = read("Js/amr-mind.js");
const parts = JSON.parse(read("Assets/amr-natural/parts.json"));
// The page itself, as far as he needs it.
const root = () => Object.assign(new EventTarget(), { dataset: {}, scrollHeight: 9000, classList: { on: new Set(), contains(name) { return this.on.has(name); }, add(name) { this.on.add(name); }, toggle(name, on) { this.on[on ? "add" : "delete"](name); } } });
// Any method can be called on this, and nothing happens.
const standIn = (own = {}) => new Proxy(own, { get: (it, name) => name in it ? it[name] : /^[A-Z_]+$/.test(String(name)) ? name : () => 1, set: () => true });

// A browser with touch but zero reported touch points, as on mobile WebKit.
// Amr himself is a stand-in that only writes down how far he leans.
function mount(granted = true, reduced = false) {
  const leans = [];
  const amr = { shown: Promise.resolve(), playing: "", play: async () => true, lean: (x, y) => leans.push([x, y]), rest() {}, hold() {}, look() {}, destroy() {} };
  const win = Object.assign(new EventTarget(), {
    isSecureContext: true, orientation: 0, scrollY: 0, requestIdleCallback: (action) => action(),
    DeviceOrientationEvent: { requestPermission: async () => granted ? "granted" : "denied" },
    DeviceMotionEvent: { requestPermission: async () => "granted" },
    AmrParts: { load: async () => true, has: () => true, ready: () => true, mount: () => amr },
    AmrMind: { watch: () => ({ welcome() {}, answer: () => true, stop() {} }) },
  });
  const element = () => Object.assign(new EventTarget(), {
    style: {}, isConnected: true, setAttribute() {}, removeAttribute() {}, remove() {}, append() {}, contains: () => false,
  });
  const connection = new EventTarget();
  const doc = Object.assign(new EventTarget(), {
    baseURI: "https://example.test/", readyState: "complete", hidden: false, createElement: element, documentElement: root(),
  });
  runInNewContext(script, {
    window: win, document: doc, navigator: { maxTouchPoints: 0, connection }, location: { pathname: "/" },
    matchMedia: (query) => ({ matches: query.includes("coarse") || reduced }), requestIdleCallback: win.requestIdleCallback,
    screen: { width: 384, height: 816, orientation: { type: "portrait-primary", angle: 90 } },
    AbortController, CustomEvent, Event, performance, clearTimeout, setTimeout,
  });
  const actor = win.AmrSprite.mount(element());
  const tilt = (gamma) => win.dispatchEvent(Object.assign(new Event("deviceorientation"), { beta: 45, alpha: 0, gamma }));
  const listeners = () => ["devicemotion", "deviceorientation"].map(type => getEventListeners(win, type).length);
  return { actor, tilt, listeners, connection, leans, sprite: win.AmrSprite, replyPose: win.AmrSprite.replyPose };
}

test("chat matches the question and reserves playful greetings for direct messages", () => {
  const { actor, replyPose } = mount();
  const answer = (question) => Object.values(replyPose(question)).join(" ");
  try {
    assert.equal(answer("  شكرا!  "), "thanks true");
    assert.equal(answer("It's my birthday!"), "celebrate true");
    assert.equal(answer("Can I get a book for a birthday?"), "read false");
    assert.equal(answer("I'm worried about my budget"), "comfort true");
    assert.equal(answer("Tell me a joke"), "joke true");
    assert.equal(answer("قول لي نكتة"), "joke true");
    assert.equal(answer("Who is Amr?"), "me true");
    assert.equal(answer("Compare these books"), "count false");
    assert.equal(answer("كيف أبحث عن كتاب؟"), "read false");
    assert.equal(answer("How do I prepare for mentoring?"), "count false");
    assert.equal(replyPose("What is Fintech Bilinguals?"), null);
  } finally { actor.destroy(); }
});

test("gyro distinguishes all axes, rejects noise, ignores the return and remaps landscape", () => {
  const create = runInNewContext(between("function createGyro()", "// How the phone is held") + "\ncreateGyro");
  const sweep = (alpha, beta, gamma, angle=0) => {
    const detector=create(), seen=[];
    for (let i=0; i<52; i++) {
      const sign=i<22?1:i<30?0:-1;
      const result=detector.sample({alpha:sign*alpha,beta:sign*beta,gamma:sign*gamma},i*17,angle);
      if (result) seen.push(result);
    }
    detector.reset();
    assert.equal(detector.active(900),false);
    assert.equal(detector.vector.x,0);
    return seen;
  };
  assert.deepEqual(sweep(8,5,14),[]);
  assert.deepEqual(sweep(80,0,0),[]);
  assert.deepEqual(sweep(145,0,0),["turn-left"]);
  assert.deepEqual(sweep(-145,0,0),["turn-right"]);
  assert.deepEqual(sweep(0,144,0),["pitch-forward"]);
  assert.deepEqual(sweep(0,-140,0),["pitch-back"]);
  assert.deepEqual(sweep(0,0,140),["sweep-right"]);
  assert.deepEqual(sweep(0,0,-140),["sweep-left"]);
  assert.deepEqual(sweep(0,140,0,90),["sweep-right"]);
  assert.deepEqual(sweep(235,0,0),["twist"]);
  const g=create();
  for (let i=0;i<25;i++) assert.equal(g.sample({alpha:-45,beta:56,gamma:-54},i*16),null);
  assert(g.pose.x<-.5 && g.pose.y>.5 && g.pose.z>.45);
  for (let i=25;i<100;i++) g.sample({alpha:0,beta:0,gamma:0},i*16,0,{x:-18,y:21,z:13});
  assert(g.active(1600) && g.pose.x<-.5 && g.pose.y>.6 && g.pose.z>.35);
  for (let i=100;i<170;i++) g.sample({alpha:0,beta:0,gamma:0},i*16,0,{x:0,y:0,z:0});
  assert(!g.active(2720));
  assert(Math.hypot(g.pose.x,g.pose.y,g.pose.z)<1e-6);
  g.sample({alpha:0,beta:0,gamma:0},2800,90);
  assert.equal(g.pose.y,0);
  const d=create();
  for (let i=0; i<80; i++) assert.equal(d.sample({alpha:i%2?120:-120},i*16),null);
  assert.equal(d.sample(null,1400),null);
});

test("tilt waits for consent, survives bandwidth changes and detaches when hidden or disabled", async () => {
  const { actor, tilt, listeners, connection, leans } = mount();
  try {
    assert.deepEqual(listeners(), [0,0]);
    assert.equal(actor.motionStatus().offer, true);
    assert.equal(await actor.enableMotion(), true);
    assert.deepEqual(listeners(), [1,1]);
    await new Promise(setImmediate);                // he has woken up by now
    tilt(0);
    tilt(24);
    assert(leans.at(-1)[0] > .1);
    connection.dispatchEvent(new Event("change"));
    tilt(-24);
    assert(leans.at(-1)[0] < -.1);
    actor.setOpen(true);
    assert.deepEqual(listeners(), [0,0]);
    assert.deepEqual(leans.at(-1), [0,0]);
    actor.setOpen(false);
    assert.deepEqual(listeners(), [1,1]);
    actor.disableMotion();
    assert.deepEqual(listeners(), [0,0]);
    assert.equal(actor.motionStatus().offer, false);
  } finally { actor.destroy(); }
});

test("declined, cancelled and reduced-motion visits never subscribe", async () => {
  for (const [granted, reduced] of [[false,false],[true,false],[true,true]]) {
    const { actor, listeners } = mount(granted,reduced);
    try {
      if (reduced) assert.equal(actor.motionStatus().offer, false);
      const pending = actor.enableMotion();
      if (granted && !reduced) actor.disableMotion();
      assert.equal(await pending, false);
      assert.deepEqual(listeners(), [0,0]);
      assert.equal(actor.motionStatus().offer, false);
    } finally { actor.destroy(); }
  }
});

test("the visitor can keep him still", async () => {
  const { actor, sprite, tilt, listeners, leans } = mount();
  try {
    await actor.enableMotion();
    await new Promise(setImmediate);
    sprite.keepStill(true);
    assert.equal(sprite.still, true);
    assert.deepEqual(listeners(), [0,0]);
    assert.equal(actor.motionStatus().available, false);
    const before = leans.length;
    tilt(24);
    assert.equal(leans.length, before);
    sprite.keepStill(false);
    assert.equal(sprite.still, false);
    assert.deepEqual(listeners(), [1,1]);
  } finally { actor.destroy(); }
});

test("his pictures are complete, fit their sheets and stay light", () => {
  const { sheets, legs, bodies, arms, head, faces, eyes, mouths, speech } = parts, names = Object.keys(sheets);
  const weigh = (list) => list.reduce((sum, name) => sum + statSync(file("Assets/amr-natural/" + name)).size, 0);
  const large = names.map(name => name + ".webp"), small = names.map(name => name + "-small.webp"), other = ["amr.webp", "paper.webp", "parts.json"];
  assert.deepEqual(readdirSync(file("Assets/amr-natural/")).sort(), [...large, ...small, ...other].sort(), "A file is missing or not used");
  assert(weigh(large) < 1000000, "The pictures for the chat exceed 1 MB");
  assert(weigh(small) < 400000, "The pictures for the corner of the page exceed 400 kB");
  assert(weigh(["amr.webp"]) < 12000, "The first picture on every page exceeds 12 kB");

  const pictures = { legs, head, ...faces, ...Object.fromEntries(Object.entries(arms).flatMap(([name, arm]) => [[name, arm], [name + ", upper arm", arm.upper || arm]])),
    ...Object.fromEntries(Object.entries(bodies).map(([name, { top, whole }]) => [name + ", body", top || whole])) };
  // He is drawn on 1024 x 1536 and shown a little wider, so that no hand is cut off when he swings it. His soles are at 1406.
  const place = ([x, y]) => x >= 0 && x <= 1026 && y >= 0 && y < 1420;
  for (const [name, { sheet, at: [x, y, width, height], from: [left, top], scale }] of Object.entries(pictures)) {
    assert(sheets[sheet] && x >= 0 && y >= 0 && x + width <= sheets[sheet][0] && y + height <= sheets[sheet][1], name + " lies outside its sheet");
    assert(place([left, top]) && place([left + width / scale, top + height / scale]), name + " would be cut off");
  }
  for (const [name, { joints }] of Object.entries(arms)) assert(joints.length === 4 && joints.every(place), name + " needs a shoulder, an elbow, a wrist and a fingertip");
  for (const [name, { joints }] of Object.entries(bodies)) {
    for (const [limb, count] of [["spine", 2], ["armL", 4], ["armR", 4], ["legL", 4], ["legR", 4]]) assert(joints[limb]?.length === count && joints[limb].every(place), `${name} needs ${count} joints for ${limb}`);
  }
  for (const [name, face] of Object.entries(eyes)) assert(faces[face], `The eyes "${name}" need the face ${face}`);
  for (const [name, [face, much]] of Object.entries(mouths)) assert(faces[face] && much > 0 && much <= 1, `The mouth "${name}" needs the face ${face}`);
  for (const mouth of Object.keys(speech)) assert(mouths[mouth] || ["teeth", "pause"].includes(mouth), "He can't speak without the mouth " + mouth);
});

test("every reaction is complete and runs from beginning to end", async () => {
  // His data and all his movements are real. The pictures are stand-ins, and WebGL only looks at the numbers it gets.
  const bound = {};
  let start = 0;
  const gl = standIn({
    canvas: standIn({ width: 0, height: 0 }), createBuffer: () => ({}), getParameter: () => bound.ELEMENT_ARRAY_BUFFER,
    bindBuffer: (kind, buffer) => { bound[kind] = buffer; }, bufferData: (kind, values) => { bound[kind].values = values; },
    vertexAttribPointer: (_, size, type, whole, stride, offset) => { if (size === 4) start = offset / 4; },
    drawElements: (_, count, type, offset) => {
      const order = bound.ELEMENT_ARRAY_BUFFER.values, knots = bound.ARRAY_BUFFER.values;
      assert(offset / 2 + count <= order.length, "draws more than there is");
      for (const knot of order.subarray(offset / 2, offset / 2 + count)) assert(Math.abs(knots[start + knot * 5]) + Math.abs(knots[start + knot * 5 + 1]) < 5000, "loses a part of him");
    },
  });
  const win = {}, context = standIn();
  const world = createContext({
    window: win, document: { baseURI: "https://example.test/", createElement: () => ({ getContext: () => gl }), documentElement: root() }, navigator: {}, matchMedia: () => ({}), performance, URL,
    fetch: async () => ({ ok: true, json: async () => parts }), Image: class { width = 2048; height = 2048; async decode() {} }, Path2D: class {},
  });
  runInContext("let seed = 7; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;", world);
  runInContext(read("Js/amr-parts.js"), world);
  const { load, ready, read: next, figure, VIEW, REST, EXTRAS } = win.AmrParts;
  assert.equal(await load(), true);
  await new Promise(setImmediate);

  assert.equal(Object.keys(parts.reactions).length, 85);
  for (const [name, { steps, still = 0, end, loop }] of Object.entries(parts.reactions)) {
    assert(ready(name), name + " waits for a picture that never comes");
    assert(steps[still] && end > steps.at(-1)[0] && (loop == null || steps[loop]), name + " has no still picture, no end or no loop");
    let state = REST;
    for (const [i, [time, words]] of steps.entries()) {
      const said = `${name}: "${words}" `, [then, moves] = next(state, words);
      assert(i ? time > steps[i - 1][0] : time === 0, said + "comes at the wrong time");
      assert.deepEqual(Object.keys(then), Object.keys(REST), said + "has an unknown word");
      for (const [key, value] of Object.entries(then)) if (typeof REST[key] === "number") assert(Number.isFinite(value), said + "needs a number for " + key);
      const lists = { body: parts.bodies, left: parts.arms, right: { pocket: 1, ...parts.arms }, eyes: parts.eyes, mouth: parts.mouths, fx: Object.fromEntries(EXTRAS.map(extra => [extra, 1])) };
      for (const [key, list] of Object.entries(lists)) assert(!then[key] || list[then[key]], said + "asks for the unknown " + then[key]);
      for (const [move, much] of moves) assert(/^(?:nod|shake|hop|leap|clap|sip)$/.test(move) ? much > 0 : /^(?:wave|beat)$/.test(move) && /^(?:left|right|both)$/.test(much), said + "has the unknown movement " + move);
      state = then;
    }

    const amr = figure();
    amr.aim(state = REST);
    for (let time = -400, i = 0; time < Math.min(end, 9000) + 900; time += 8) {
      while (steps[i]?.[0] <= time) {
        const [then, moves] = next(state, steps[i++][1]);
        amr.aim(state = then);
        for (const [move, much] of moves) amr.move(move, much);
      }
      if (time === end) amr.aim(REST);
      amr.step(8);
      if (time % 80) continue;
      try { amr.draw(context, VIEW, 120, 144, false); } catch (error) { assert.fail(`${name} ${error.message} after ${time} ms`); }
    }
  }
});

test("the site only asks for reactions he knows", () => {
  const asked = new Set(runInNewContext(between("const TOUCHES", "function replyPose") + between("const MOVED", "function mount(host") +
    "[...Object.values(TOUCHES).flat(), ...Object.keys(SAID), ...Object.keys(ABOUT), ...Object.values(MOVED), ...INVITES]"));
  for (const source of [script.slice(script.indexOf("function mount(host")), read("Js/mascot-assistant.js")]) {
    for (const [, words] of source.matchAll(/\b(?:answer|act|play|react)\(([^()]*)/g)) for (const [, name] of words.matchAll(/'([a-z-]+)'/g)) asked.add(name);
  }
  const { TOPICS, MEANINGS, ROLES, AFTER, PLAIN } = visitor().mind;
  for (const list of [...Object.values(TOPICS).flatMap(({ stays, press }) => [stays, press]), ...MEANINGS.map(([, names]) => names), ...Object.values(ROLES), ...Object.values(AFTER), PLAIN]) for (const name of list) asked.add(name);
  // In the rest of that file they stand in lists such as ['cheer', 'jump'], or after a time or a question mark.
  const rest = mind.slice(mind.indexOf("function watch(host"));
  for (const [, names] of rest.matchAll(/\[((?:'[a-z][a-z-]*'(?:, )?)+)\]/g)) for (const [, name] of names.matchAll(/'([a-z-]+)'/g)) asked.add(name);
  for (const [, name] of rest.matchAll(/(?:\? |: |\d, )'([a-z-]+)'/g)) asked.add(name);
  assert(asked.size > 65);
  for (const name of asked) assert(parts.reactions[name], "The site asks for the unknown reaction " + name);
});

test("he knows every section and every career entry of the site", () => {
  const { TOPICS, PAGES, ROLES, AFTER } = visitor().mind;
  const pages = ["_index", "books", "speaking", "mentoring", "agentic-banking", "speaker-kit", "ar"].map(name => read(name + ".html")).join("\n");
  const there = (selector) => selector.split(",").every(part => {
    const [, kind, name] = part.trim().match(/^([.#])([\w-]+)$/);
    return kind === "#" ? pages.includes(`id="${name}"`) || pages.includes(`id=${name}`) : new RegExp(`class="[^"]*(?<![\\w-])${name}(?![\\w-])`).test(pages);
  });
  for (const [name, { at }] of Object.entries(TOPICS)) for (const part of at.split(",")) assert(there(part), `No page has the section ${part} of "${name}"`);
  for (const [path, topic] of Object.entries(PAGES)) assert(TOPICS[topic] && statSync(file(path.slice(1) + ".html")).size, path + " has no topic");
  const entries = new Set([...read("_index.html").matchAll(/data-object="?([\w-]+)/g)].map(([, name]) => name));
  assert(entries.size > 20);
  assert.deepEqual(Object.keys(ROLES).sort(), [...entries].sort(), "Give every object of the career its part in ROLES");
  assert(Object.keys(AFTER).length);
});

test("the words on a link tell him what it is", () => {
  const { meaning } = visitor().mind;
  const said = (words) => meaning(words)?.[0] ?? (meaning(words) ? "only a sign" : "nothing");
  for (const [words, name] of Object.entries({
    "Copy English bio": "catch", "نسخ النبذة": "catch", "Free EPUB": "catch", "Print or save as PDF": "catch", "Headshot (JPG, 400 × 400)": "catch",
    "Next session": "only a sign", "Later →": "only a sign", "Remove bookmark": "only a sign",
    "Leading Human–AI Teams on Amazon, opens in a new tab": "thanks", "Invite Amr to speak ↓": "meet", "دعوة للتحدث": "meet", "Book a mentoring session": "meet",
    "تواصل معي على لينكدإن": "call", "Listen on Spotify ↗": "hum", "Watch on YouTube ↗": "look", "See 3 photos": "look", "50%": "count",
    "Try a 15-minute retrospective ↓": "noted", "Read all 13 chapters free ↗": "read", "اقرأ الشرح بالعربية": "read", "LinkedIn": "love", "Bookmark": "saved", "Agile at Work": "nothing",
  })) assert.equal(said(words), name, words);
});

test("he floats while the page rushes past, and lands", async () => {
  const { pass, scroll, played } = visitor({ height: 9000 });
  await pass(12000);
  await scroll(.3, 900);
  assert.deepEqual(played(), [], "Slow reading is no reason to fly");
  await scroll(2, 1500);
  await pass(1000);
  assert.deepEqual(played(), ["glide", "rest"]);
  await scroll(6, 700);
  await scroll(2, 600, false);
  await pass(1000);
  assert.deepEqual(played(), ["fall", "glide", "rest"]);
  await scroll(-4, 3000);
  await pass(1200);
  assert.deepEqual(played(), ["soar", "rest", "cheer"], "He is glad to be at the top again");
});

test("he answers what is pressed, and has manners", async () => {
  const { pass, press, played, tell, world, control, amr } = visitor();
  await pass(12000);
  press(control("Copy English bio"));
  assert.deepEqual(played(), ["catch"]);
  press(control("Listen on Spotify"));
  assert.deepEqual(played(), [], "He finishes the first moment of an answer");
  await pass(950);
  assert.deepEqual(played(), ["hum"], "The next answer had to wait, but it comes");
  await pass(5000);
  const next = control("Next event");
  for (let i = 0; i < 5; i++) { press(next); await pass(400); }
  assert.deepEqual(played(), ["~nod", "~beat", "~nod", "~beat", "count"], "Again and again is only worth a sign");
  await pass(8000);

  world.document.activeElement = control("", "input");
  assert.equal(tell(["wow"]), false, "He keeps still while somebody types");
  world.document.activeElement = null;
  world.document.elementFromPoint = () => control("A viewer lies over him");
  assert.equal(tell(["wow"]), false, "Nobody would see him");
  world.document.elementFromPoint = () => world.host;
  world.free = false;
  assert.equal(tell(["wow"]), false);
  world.free = true;
  amr.playing = "pat";                                  // a finger is on him, or the chat has asked for something
  assert.equal(tell(["wow"]), false, "He doesn't interrupt what he was asked for");
  amr.playing = "";
  assert.equal(tell(["wow", "clap"]), true);
  await pass(5000);
  assert.equal(tell(["wow", "clap"]), true);
  assert.deepEqual(played(), ["wow", "clap"], "He takes turns");
});

test("he remembers on the next page, and what he remembers stays small", async () => {
  const first = visitor({ path: "/books" });
  first.watching.welcome();
  await first.pass(40000);
  assert.equal(first.played()[0], "hello");
  assert.equal(first.watching.interest(), "books");
  first.watching.stop();
  const second = visitor({ path: "/speaking", store: first.store });
  second.watching.welcome();
  await second.pass(3000);
  assert.deepEqual(second.played(), ["lecture"], "He goes on instead of greeting again");
  second.watching.stop();
  assert.deepEqual(Object.keys(second.store.session), ["amr-visit-v1"]);
  assert.deepEqual(Object.keys(second.store.local), ["amr-visitor-v1"]);
  assert.deepEqual(Object.keys(JSON.parse(second.store.local["amr-visitor-v1"])), ["day"]);
  const later = visitor({ store: { session: {}, local: { "amr-visitor-v1": JSON.stringify({ day: "Mon Dec 21 2026" }) } } });
  later.watching.welcome();
  assert.deepEqual(later.played(), ["welcome-back"]);
  await later.pass(3000);
  later.watching.stop();
  assert.equal(await later.pass(60000), 0, "Nothing goes on after he has stopped");
});

// A visitor on a page without a browser. The test turns the clock with pass(), and a stand-in for Amr writes down what he is asked for.
function visitor({ path = "/", height = 9000, store = { session: {}, local: {} } } = {}) {
  let time = 1000, serial = 0, timers = [], log = [], end = null;
  const setTimer = (action, ms = 0) => { timers.push({ id: ++serial, at: time + ms, action }); return serial; };
  const clearTimer = (id) => { timers = timers.filter(timer => timer.id !== id); };
  async function pass(ms) {
    const until = time + ms;
    let count = 0;
    for (;;) {
      const [next] = timers.filter(timer => timer.at <= until).sort((a, b) => a.at - b.at || a.id - b.id);
      if (!next) break;
      time = Math.max(time, next.at);
      clearTimer(next.id);
      next.action();
      count++;
      await new Promise(setImmediate);
    }
    time = until;
    return count;
  }
  const amr = {
    playing: "", glanceAway() {}, look() {}, ride() {}, point() {}, hold() {}, enlarge() {},
    nudge: (what) => log.push("~" + what),
    play(name, rounds) {
      end?.(false);
      log.push(amr.playing = name);
      return new Promise(done => { end = done; if (rounds === 1) setTimer(() => { if (end === done) { amr.playing = ""; end = null; done(true); } }, 2400); });
    },
    rest() { log.push("rest"); amr.playing = ""; end?.(false); end = null; },
  };
  const box = { left: 900, top: 560, right: 978, bottom: 692, width: 78, height: 132 };
  // Something on the page: a link, unless it is said to be a field. It has the words that the visitor reads.
  const control = (words, tag = "a") => ({
    textContent: words, title: "", type: tag === "input" ? "text" : "", isConnected: true, parentElement: null,
    getAttribute: () => null, hasAttribute: () => false, getBoundingClientRect: () => ({ ...box, left: 100, right: 178 }),
    matches: (selector) => tag === "input" && /^input/.test(selector), closest(selector) { return selector.startsWith("a[href]") ? this : null; },
  });
  const host = Object.assign(new EventTarget(), { contains: (el) => el === host, getBoundingClientRect: () => box, style: { setProperty() {}, removeProperty() {} } });
  const keeper = (kept) => ({ getItem: (key) => kept[key] ?? null, setItem: (key, value) => { kept[key] = value; } });
  const win = Object.assign(new EventTarget(), { AmrParts: { has: () => true, ready: () => true }, sessionStorage: keeper(store.session), localStorage: keeper(store.local) });
  const doc = Object.assign(new EventTarget(), {
    documentElement: Object.assign(root(), { scrollHeight: height }), body: { append() {} }, hidden: false, activeElement: null, elementFromPoint: () => host, elementsFromPoint: () => [host],
    querySelectorAll: () => [], getSelection: () => null, createElement: () => ({}),
  });
  const world = createContext({ window: win, document: doc, location: { pathname: path }, innerWidth: 1000, innerHeight: 800, scrollY: 0, matchMedia: () => ({}), performance: { now: () => time }, setTimeout: setTimer, clearTimeout: clearTimer, AbortController });
  Object.assign(world, { host, free: true });
  runInContext(mind, world);
  const watching = win.AmrMind.watch(host, amr, { free: () => world.free, load() {}, lean() {} });
  // Sixty times a second, at so many screens per second.
  async function scroll(speed, ms, fresh = true) {
    if (fresh) await pass(300);
    for (const until = time + ms; time < until;) {
      world.scrollY = Math.min(height - 800, Math.max(0, world.scrollY + speed * 800 * .016));
      win.dispatchEvent(new Event("scroll"));
      await pass(16);
    }
  }
  const press = (target) => doc.dispatchEvent(Object.defineProperty(new Event("click"), "target", { value: target }));
  return { mind: win.AmrMind, watching, pass, scroll, press, control, world, amr, store, tell: watching.answer, played: () => log.splice(0) };
}

function between(from, to) {
  const start = script.indexOf(from), end = script.indexOf(to, start);
  assert(start >= 0 && end > start, `"${from}" or "${to}" is no longer in Js/amr-sprite.js`);
  return script.slice(start, end);
}
